import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import Firecrawl from "@mendable/firecrawl-js";
import { fromBranding, type ThemeTokens } from "./theme-tokens";
import { generateText } from "ai";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

const schema = z.object({ url: z.string().url() });

export const extractTheme = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => schema.parse(d))
  .handler(async ({ data }): Promise<{ tokens: ThemeTokens; raw: any; logo?: string }> => {
    const apiKey = process.env.FIRECRAWL_API_KEY;
    if (!apiKey) throw new Error("FIRECRAWL_API_KEY not configured");
    const fc = new Firecrawl({ apiKey });
    const result: any = await fc.scrape(data.url, {
      formats: ["branding"],
      onlyMainContent: false,
    });
    const branding = result?.branding ?? result?.data?.branding;
    if (!branding) throw new Error("No branding extracted from this URL");
    return {
      tokens: fromBranding(branding),
      raw: branding,
      logo: branding?.logo ?? branding?.images?.logo,
    };
  });

function absolutizeUrl(value: string, baseUrl: string): string {
  try {
    return new URL(value, baseUrl).toString();
  } catch {
    return value;
  }
}

// Keep the target site's structure and useful class names, but remove active code.
// We preserve layout CSS separately in the preview iframe, then AI adds a theme override layer.
function sanitizeHtml(html: string, baseUrl: string): string {
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const body = bodyMatch?.[1] ?? html;
  return body
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/<form([^>]*)\saction=["'][^"']*["']([^>]*)>/gi, "<form$1$2>")
    .replace(/\son[a-z]+="[^"]*"/gi, "")
    .replace(/\son[a-z]+='[^']*'/gi, "")
    .replace(/\s(?:href|src)=(['"])(?!https?:|mailto:|tel:|data:|#|\/\/)(.*?)\1/gi, (_m, q, path) => {
      const attr = _m.trim().startsWith("href") ? "href" : "src";
      return ` ${attr}=${q}${absolutizeUrl(path, baseUrl)}${q}`;
    });
}

function extractBodyClass(html: string): string {
  return html.match(/<body[^>]*\sclass=["']([^"']+)["'][^>]*>/i)?.[1]?.slice(0, 400) ?? "";
}

/**
 * Heuristically detect whether the target site is dark or light mode.
 * Looks at <meta name="color-scheme">, <html data-theme>, html/body class,
 * inline style backgrounds, and the most common bg-color in <style> blocks.
 */
function detectTargetScheme(rawHtml: string, sourceCss: string[]): "dark" | "light" {
  const html = rawHtml.slice(0, 200_000);
  const meta = html.match(/<meta[^>]+name=["']color-scheme["'][^>]+content=["']([^"']+)["']/i)?.[1] ?? "";
  if (/dark/i.test(meta) && !/light/i.test(meta)) return "dark";
  if (/light/i.test(meta) && !/dark/i.test(meta)) return "light";
  const htmlTag = html.match(/<html[^>]*>/i)?.[0] ?? "";
  const bodyTag = html.match(/<body[^>]*>/i)?.[0] ?? "";
  if (/\b(dark|night|theme-dark|is-dark)\b/i.test(htmlTag + " " + bodyTag)) return "dark";
  if (/data-theme=["']dark["']|data-color-mode=["']dark["']/i.test(htmlTag + bodyTag)) return "dark";
  const inlineBg = (bodyTag.match(/background(?:-color)?\s*:\s*([^;"']+)/i)?.[1] ?? "").trim();
  const css = sourceCss.join("\n").slice(0, 30_000);
  const bgMatch = css.match(/(?:html|body)[^{]*\{[^}]*background(?:-color)?\s*:\s*([^;}]+)/i)?.[1] ?? inlineBg;
  const isDarkColor = (c: string): boolean | null => {
    const s = c.trim().toLowerCase();
    if (!s) return null;
    let r = 255, g = 255, b = 255;
    const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})\b/);
    if (hex) {
      const h = hex[1].length === 3 ? hex[1].split("").map((x) => x + x).join("") : hex[1];
      r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16);
    } else {
      const rgb = s.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
      if (rgb) { r = +rgb[1]; g = +rgb[2]; b = +rgb[3]; }
      else if (/^black$|^#000\b/.test(s)) return true;
      else if (/^white$|^#fff\b/.test(s)) return false;
      else return null;
    }
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    return lum < 0.5;
  };
  const d = isDarkColor(bgMatch);
  if (d === true) return "dark";
  if (d === false) return "light";
  return "light";
}

export const scrapePage = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => schema.parse(d))
  .handler(async ({ data }): Promise<{ html: string; title?: string; sourceCss: string[]; stylesheets: string[]; baseUrl: string; bodyClass: string; targetScheme: "dark" | "light" }> => {
    const apiKey = process.env.FIRECRAWL_API_KEY;
    if (!apiKey) throw new Error("FIRECRAWL_API_KEY not configured");
    const fc = new Firecrawl({ apiKey });
    const result: any = await fc.scrape(data.url, {
      formats: ["html", "rawHtml"],
      onlyMainContent: false,
    });
    const rawHtml: string = result?.rawHtml ?? result?.data?.rawHtml ?? result?.html ?? "";
    const html: string = result?.html ?? result?.data?.html ?? "";
    if (!html && !rawHtml) throw new Error("No HTML returned for this URL");
    // Pull <style> blocks and external stylesheet hrefs from raw HTML
    const sourceCss: string[] = [];
    const styleRe = /<style[^>]*>([\s\S]*?)<\/style>/gi;
    let m: RegExpExecArray | null;
    while ((m = styleRe.exec(rawHtml)) !== null) {
      const s = m[1].trim();
      if (s) sourceCss.push(s);
    }
    const stylesheets: string[] = [];
    const linkRe = /<link[^>]*rel=["']?stylesheet["']?[^>]*href=["']([^"']+)["'][^>]*>/gi;
    while ((m = linkRe.exec(rawHtml)) !== null) {
        stylesheets.push(absolutizeUrl(m[1], data.url));
    }
    const targetScheme = detectTargetScheme(rawHtml, sourceCss);
    return {
      html: sanitizeHtml(html || rawHtml, data.url),
      title: result?.metadata?.title ?? result?.data?.metadata?.title,
      sourceCss: sourceCss.slice(0, 8),
      stylesheets: stylesheets.slice(0, 20),
      baseUrl: data.url,
      bodyClass: extractBodyClass(rawHtml || html),
      targetScheme,
    };
  });

const reskinSchema = z.object({
  html: z.string().min(1),
  tokens: z.any(),
  sourceCss: z.array(z.string()).optional(),
  stylesheets: z.array(z.string()).optional(),
  targetScheme: z.enum(["dark", "light"]).optional(),
});

function structuralSample(html: string, max = 6000): string {
  // Strip text content longer than 80 chars to focus AI on tags/classes/ids
  const compressed = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/>([^<]{80,})</g, (_m, t) => ">" + String(t).slice(0, 80) + "…<")
    .replace(/\s+/g, " ");
  return compressed.length > max ? compressed.slice(0, max) + "…" : compressed;
}

function fallbackReskinCss(): string {
  return `#custom-root{font-family:var(--font-body);color:var(--text-primary);background:var(--background);min-height:100%;line-height:var(--line-height)}#custom-root :is(header,nav,main,section,footer){background:transparent;color:inherit}#custom-root :is(h1,h2,h3,h4,h5,h6){font-family:var(--font-heading);color:var(--text-primary);letter-spacing:var(--letter-spacing);line-height:1.12}#custom-root h1{font-size:var(--fs-h1)}#custom-root h2{font-size:var(--fs-h2)}#custom-root h3{font-size:var(--fs-h3)}#custom-root p,#custom-root li{color:var(--text-secondary);font-size:var(--fs-body)}#custom-root a{color:var(--link)}#custom-root :is(button,[role=button],input[type=submit],a[class*=button],a[class*=btn],.btn,.button){background:var(--btn-primary-bg)!important;color:var(--btn-primary-text)!important;border-color:var(--btn-primary-bg)!important;border-radius:var(--btn-primary-radius);box-shadow:var(--shadow-sm);font-family:var(--font-body);font-weight:var(--fw-medium)}#custom-root :is(input,textarea,select){background:var(--surface);color:var(--text-primary);border:1px solid var(--border);border-radius:var(--radius)}#custom-root :is(article,.card,[class*=card],[class*=panel],[class*=tile]){background:var(--surface);border-color:var(--border);border-radius:var(--radius);box-shadow:var(--shadow-sm)}#custom-root img{max-width:100%;height:auto}`;
}

/**
 * Ask the AI to generate a re-skin stylesheet targeted at the scraped HTML's
 * actual classes / tags / structure, using the extracted design tokens.
 * This produces a far better visual than blindly stripping styles.
 */
/**
 * Build a small CSS variable override block that recalibrates the extracted
 * design tokens to the target site's color scheme. If the target is dark and
 * the theme is light, we invert background/surface/text and keep primary/accent
 * hues — and vice versa. This keeps the target's vibe while applying the brand.
 */
function schemeCalibrationCss(tokens: any, targetScheme: "dark" | "light"): string {
  const themeScheme = (tokens?.colorScheme === "dark" ? "dark" : "light") as "dark" | "light";
  if (themeScheme === targetScheme) return "";
  if (targetScheme === "dark") {
    return `#custom-root{--background:#0b0d10;--surface:#15181d;--surface-2:#1c2026;--border:#2a2f37;--text-primary:#f5f7fa;--text-secondary:#b8c0cc;--text-tertiary:#8a93a1;--link:var(--accent,var(--primary));color-scheme:dark}`;
  }
  return `#custom-root{--background:#ffffff;--surface:#f7f8fa;--surface-2:#eef0f4;--border:#e2e6ec;--text-primary:#0f1115;--text-secondary:#3b4252;--text-tertiary:#6b7280;--link:var(--primary);color-scheme:light}`;
}

export const aiReskinCss = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => reskinSchema.parse(d))
  .handler(async ({ data }): Promise<{ css: string }> => {
    const key = process.env.LOVABLE_API_KEY;
    const targetScheme = data.targetScheme ?? "light";
    const calibration = schemeCalibrationCss(data.tokens, targetScheme);
    if (!key) return { css: calibration + fallbackReskinCss() };
    const sample = structuralSample(data.html);
    const cssSample = (data.sourceCss ?? []).join("\n\n").replace(/\s+/g, " ").slice(0, 5000);
    const t = data.tokens;
    const gw = createLovableAiGatewayProvider(key);
    const prompt = `You are a senior product UI engineer doing a safe theme transfer. The target page keeps its original layout CSS where possible. Write a single <style>-ready OVERRIDE CSS block that intelligently changes only what can be themed: color, typography, radius, shadows, spacing polish, buttons, cards, links, forms, tables, badges, and obvious hero/header/section surfaces. Do not make raw HTML look like a generic template. Preserve the target page's layout and proportions.

SCHEME RULE (most important):
- The TARGET site is in ${targetScheme.toUpperCase()} mode. MAINTAIN ${targetScheme} mode. Background must stay ${targetScheme === "dark" ? "dark" : "light"} and text must stay readable on it.
- The extracted brand theme is ${t?.colorScheme ?? "unknown"} mode. Recalibrate intelligently: keep the brand's PRIMARY and ACCENT hues, but adapt their lightness/saturation so they hit WCAG AA on the ${targetScheme} background. Do NOT force a dark theme onto a light site or vice versa.
- Surfaces/cards should be a subtle tint of the background (slightly lighter on dark, slightly darker on light), never the opposite scheme.

CSS RULES (strict):
- Output ONLY raw CSS. No markdown fences, no commentary, no <style> tags.
- All scoped under \`#custom-root\` (the wrapper div). Example: \`#custom-root h1 { ... }\`.
- Use \`var(--primary)\`, \`var(--background)\`, \`var(--surface)\`, \`var(--border)\`, \`var(--text-primary)\`, \`var(--text-secondary)\`, \`var(--accent)\`, \`var(--font-heading)\`, \`var(--font-body)\`, \`var(--radius)\`, \`var(--fs-h1)\`, \`var(--fs-body)\`, \`var(--shadow-md)\`, \`var(--gradient-hero)\` — DO NOT hard-code colors / fonts / sizes.
- Use actual selectors/classes from the HTML and CSS sample. Prefer existing classes like hero/header/nav/card/button/feature/pricing/testimonial/footer names when present.
- Keep original grid/flex/position/display unless it is clearly broken. Do NOT flatten everything into generic max-width blocks. Do NOT reset all elements globally.
- Cover typography, header/nav, hero, sections, cards, buttons, forms, images, tables, badges, pricing/testimonial/footer if present.
- Use !important only for color/background/border-color on deeply styled components when needed.
- Hide noisy elements that don't re-skin well: \`#custom-root script, #custom-root noscript, #custom-root svg[aria-hidden], #custom-root [hidden] { display:none }\`.
- Skip rules you cannot map cleanly — do not invent visuals for icons/sprites you don't know.
- Keep total CSS under 7 KB.

TOKEN HINTS:
- theme scheme: ${t?.colorScheme}, target scheme: ${targetScheme}, radius: ${t?.radius}px, baseUnit: ${t?.baseUnit}px
- heading font: ${t?.fonts?.heading}, body font: ${t?.fonts?.body}
- accent uses: alerts, badges, highlights

HTML SAMPLE (structure only):
${sample}

SOURCE CSS SAMPLE (selectors/style clues, may be partial):
${cssSample || "No inline CSS sample available."}`;
    try {
      const r = await generateText({ model: gw("google/gemini-3-flash-preview"), prompt });
      // strip code fences if model returned any
      const css = r.text.replace(/```css|```/g, "").trim();
      return { css: calibration + "\n" + css };
    } catch (e: any) {
      return { css: `/* AI re-skin failed: ${e?.message ?? "error"} */\n${calibration}${fallbackReskinCss()}` };
    }
  });