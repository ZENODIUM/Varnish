import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { generateText } from "ai";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

const tokensSchema = z.any();

// WCAG contrast calc
function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const v = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(v, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r: number, g: number, b: number) {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return "#" + c(r) + c(g) + c(b);
}
function lum(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const la = lum(a);
  const lb = lum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
function apcaLc(text: string, bg: string) {
  // Lightweight APCA-style perceptual contrast estimate for trend analysis.
  const t = Math.pow(lum(text), 0.57);
  const b = Math.pow(lum(bg), 0.56);
  return Math.round((t - b) * 110);
}
function grade(score: number) {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}
// Color-blindness simulation matrices (Brettel/Machado approximations)
function simulate(hex: string, kind: "deuteranopia" | "protanopia" | "tritanopia"): string {
  const m = {
    deuteranopia: [0.625, 0.375, 0, 0.7, 0.3, 0, 0, 0.3, 0.7],
    protanopia: [0.567, 0.433, 0, 0.558, 0.442, 0, 0, 0.242, 0.758],
    tritanopia: [0.95, 0.05, 0, 0, 0.433, 0.567, 0, 0.475, 0.525],
  }[kind];
  const [r, g, b] = hexToRgb(hex);
  const nr = m[0] * r + m[1] * g + m[2] * b;
  const ng = m[3] * r + m[4] * g + m[5] * b;
  const nb = m[6] * r + m[7] * g + m[8] * b;
  return rgbToHex(nr, ng, nb);
}
// Perceptual delta (rough) for distinguishing two colors
function colorDistance(a: string, b: string) {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

// HSL conversion for harmony/diversity analysis
function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const [r, g, b] = hexToRgb(hex).map((c) => c / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)); break;
      case g: h = ((b - r) / d + 2); break;
      case b: h = ((r - g) / d + 4); break;
    }
    h *= 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

function harmonyScore(hues: number[]): { score: number; label: string } {
  if (hues.length < 2) return { score: 50, label: "monotone" };
  const sorted = [...hues].sort((a, b) => a - b);
  const gaps: number[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const next = sorted[(i + 1) % sorted.length];
    const gap = (next - sorted[i] + 360) % 360;
    gaps.push(gap);
  }
  // Lower variance of hue gaps => more harmonious palette
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const variance = gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length;
  const stdev = Math.sqrt(variance);
  const score = Math.max(0, Math.min(100, 100 - stdev * 0.6));
  let label = "balanced";
  const maxGap = Math.max(...gaps);
  if (maxGap > 250) label = "monochrome accent";
  else if (maxGap > 160 && maxGap < 200) label = "complementary";
  else if (gaps.every((g) => Math.abs(g - 120) < 30)) label = "triadic";
  else if (gaps.every((g) => g < 60)) label = "analogous";
  return { score: Math.round(score), label };
}
export const auditTheme = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => tokensSchema.parse(d))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    const checks = {
      textOnBg: contrast(data.colors.textPrimary, data.colors.background),
      mutedOnBg: contrast(data.colors.textSecondary, data.colors.background),
      primaryOnBg: contrast(data.colors.primary, data.colors.background),
      fgOnPrimary: contrast(data.colors.background, data.colors.primary),
      btnPrimary: contrast(data.buttons?.primary?.text ?? "#fff", data.buttons?.primary?.bg ?? data.colors.primary),
      accentOnBg: contrast(data.colors.accent, data.colors.background),
      borderOnBg: contrast(data.colors.border ?? "#e2e8f0", data.colors.background),
      textOnSurface: contrast(data.colors.textPrimary, data.colors.surface ?? data.colors.background),
      linkOnBg: contrast(data.effects?.link ?? data.colors.primary, data.colors.background),
      successOnBg: contrast(data.colors.success ?? "#10b981", data.colors.background),
      warningOnBg: contrast(data.colors.warning ?? "#f59e0b", data.colors.background),
      dangerOnBg: contrast(data.colors.danger ?? "#ef4444", data.colors.background),
    };
    const wcag = Object.entries(checks).map(([k, ratio]) => ({
      name: k,
      ratio: Math.round(ratio * 100) / 100,
      passAA: ratio >= 4.5,
      passAAA: ratio >= 7,
    }));

    // Color analysis
    const palette = [
      { name: "primary", hex: data.colors.primary },
      { name: "secondary", hex: data.colors.secondary },
      { name: "accent", hex: data.colors.accent },
      { name: "background", hex: data.colors.background },
      { name: "surface", hex: data.colors.surface ?? data.colors.background },
      { name: "text", hex: data.colors.textPrimary },
    ];
    const palWithHsl = palette.map((p) => ({ ...p, ...hexToHsl(p.hex) }));
    const accentHues = [data.colors.primary, data.colors.secondary, data.colors.accent].map((h) => hexToHsl(h).h);
    const harmony = harmonyScore(accentHues);
    const uniqueHues = new Set(palWithHsl.filter((p) => p.s > 8).map((p) => Math.round(p.h / 30))).size;

    // Font analysis
    const sameFont = data.fonts?.heading === data.fonts?.body;
    const fontPairing = sameFont ? "single-family" : "paired";

    // Overall accessibility score
    const passCount = wcag.filter((w) => w.passAA).length;
    const a11yScore = Math.round((passCount / wcag.length) * 100);

    // ====== Extra audits ======
    // 1. Color-blindness safety: primary vs background contrast after simulation
    const cbTests = (["deuteranopia", "protanopia", "tritanopia"] as const).map((kind) => {
      const simPrim = simulate(data.colors.primary, kind);
      const simBg = simulate(data.colors.background, kind);
      const ratio = contrast(simPrim, simBg);
      return { kind, simPrim, simBg, ratio: Math.round(ratio * 100) / 100, pass: ratio >= 3 };
    });
    const cbScore = Math.round((cbTests.filter((c) => c.pass).length / cbTests.length) * 100);

    // 2. Status-color distinguishability
    const statusPairs: Array<[string, string, string]> = [
      ["success/warning", data.colors.success ?? "#10b981", data.colors.warning ?? "#f59e0b"],
      ["warning/danger", data.colors.warning ?? "#f59e0b", data.colors.danger ?? "#ef4444"],
      ["success/danger", data.colors.success ?? "#10b981", data.colors.danger ?? "#ef4444"],
    ];
    const statusDist = statusPairs.map(([name, a, b]) => ({ name, dist: Math.round(colorDistance(a, b)) }));
    const statusOk = statusDist.every((s) => s.dist >= 120);

    // 3. Saturation & lightness profile
    const sats = palWithHsl.map((p) => p.s);
    const lights = palWithHsl.map((p) => p.l);
    const avgSat = Math.round(sats.reduce((a, b) => a + b, 0) / sats.length);
    const lightRange = Math.round(Math.max(...lights) - Math.min(...lights));

    // 4. Heading hierarchy ratio
    const fs = data.fontSizes ?? {};
    const h1h2 = fs.h1 && fs.h2 ? Math.round((fs.h1 / fs.h2) * 100) / 100 : 0;
    const h2h3 = fs.h2 && fs.h3 ? Math.round((fs.h2 / fs.h3) * 100) / 100 : 0;
    const h3body = fs.h3 && fs.body ? Math.round((fs.h3 / fs.body) * 100) / 100 : 0;
    const goodHierarchy = h1h2 >= 1.2 && h1h2 <= 2.2 && h2h3 >= 1.15 && h2h3 <= 2 && h3body >= 1.15;

    // 5. Body size accessibility
    const bodyOk = (fs.body ?? 16) >= 14;

    // 6. Brand cohesion: distance between primary and accent (want > 80, < 380)
    const primAccentDist = Math.round(colorDistance(data.colors.primary, data.colors.accent));
    const accentDistinct = primAccentDist >= 60;

    // 7. Dark mode readiness (bg luminance)
    const bgLum = Math.round(lum(data.colors.background) * 1000) / 10;
    const isDark = bgLum < 20;

    // 8. Touch target size (button padding implied via baseUnit)
    const minTap = (data.baseUnit ?? 8) * 5; // approx
    const tapOk = minTap >= 40;

    // 9. Border visibility against bg
    const borderVisible = contrast(data.colors.border ?? "#e2e8f0", data.colors.background) >= 1.2;

    // 10. Link distinct from body text
    const linkVsText = Math.round(colorDistance(data.effects?.link ?? data.colors.primary, data.colors.textPrimary));
    const linkDistinct = linkVsText >= 60;

    // 11. More recognizable standards / score dimensions
    const wcagLargePass = wcag.filter((w) => w.ratio >= 3).length;
    const apca = [
      { name: "body text", lc: Math.abs(apcaLc(data.colors.textPrimary, data.colors.background)), target: 60 },
      { name: "muted text", lc: Math.abs(apcaLc(data.colors.textSecondary, data.colors.background)), target: 45 },
      { name: "primary links", lc: Math.abs(apcaLc(data.effects?.link ?? data.colors.primary, data.colors.background)), target: 60 },
      { name: "button text", lc: Math.abs(apcaLc(data.buttons?.primary?.text ?? "#fff", data.buttons?.primary?.bg ?? data.colors.primary)), target: 60 },
    ].map((a) => ({ ...a, pass: a.lc >= a.target }));
    const apcaScore = Math.round((apca.filter((a) => a.pass).length / apca.length) * 100);

    const visualBalanceScore = Math.round(Math.max(0, Math.min(100, 100 - Math.abs(avgSat - 48) * 0.9 - Math.max(0, 55 - lightRange) * 0.45)));
    const hierarchyScore = goodHierarchy ? 100 : Math.round(55 + Math.min(35, (h1h2 + h2h3 + h3body) * 8));
    const interactionScore = Math.round(((tapOk ? 1 : 0) + (linkDistinct ? 1 : 0) + (borderVisible ? 1 : 0) + (contrast(data.buttons?.primary?.text ?? "#fff", data.buttons?.primary?.bg ?? data.colors.primary) >= 4.5 ? 1 : 0)) / 4 * 100);
    const brandScore = Math.round((harmony.score * 0.35) + (visualBalanceScore * 0.25) + (accentDistinct ? 20 : 8) + (statusOk ? 20 : 10));
    const inclusiveScore = Math.round((a11yScore * 0.45) + (cbScore * 0.25) + (apcaScore * 0.2) + (bodyOk && tapOk ? 10 : 4));

    const standards = [
      { name: "WCAG 2.2 AA normal text", score: a11yScore, grade: grade(a11yScore), pass: a11yScore >= 80, detail: `${passCount}/${wcag.length} token pairs pass 4.5:1.` },
      { name: "WCAG 2.2 AA large/UI text", score: Math.round((wcagLargePass / wcag.length) * 100), grade: grade(Math.round((wcagLargePass / wcag.length) * 100)), pass: wcagLargePass / wcag.length >= 0.85, detail: `${wcagLargePass}/${wcag.length} pairs pass 3:1 for large text or graphical UI.` },
      { name: "APCA perceptual contrast", score: apcaScore, grade: grade(apcaScore), pass: apcaScore >= 75, detail: `${apca.filter((a) => a.pass).length}/${apca.length} key text roles meet suggested Lc targets.` },
      { name: "Inclusive color vision", score: cbScore, grade: grade(cbScore), pass: cbScore >= 100, detail: `Primary/background checked under deuteranopia, protanopia, and tritanopia.` },
      { name: "Material Design color roles", score: Math.round((borderVisible && statusOk && linkDistinct ? 90 : 62) + (accentDistinct ? 8 : 0)), grade: grade(Math.round((borderVisible && statusOk && linkDistinct ? 90 : 62) + (accentDistinct ? 8 : 0))), pass: borderVisible && statusOk && linkDistinct, detail: `Checks semantic roles: primary, accent, link, border, success, warning, danger.` },
      { name: "Apple HIG clarity", score: Math.round((bodyOk ? 25 : 10) + (tapOk ? 25 : 8) + (goodHierarchy ? 25 : 14) + (borderVisible ? 25 : 12)), grade: grade(Math.round((bodyOk ? 25 : 10) + (tapOk ? 25 : 8) + (goodHierarchy ? 25 : 14) + (borderVisible ? 25 : 12))), pass: bodyOk && tapOk && goodHierarchy && borderVisible, detail: `Checks legibility, touch sizing, hierarchy, and surface separation.` },
      { name: "Nielsen usability heuristics", score: interactionScore, grade: grade(interactionScore), pass: interactionScore >= 75, detail: `Checks affordance visibility: links, buttons, borders, and tap areas.` },
      { name: "Brand system cohesion", score: brandScore, grade: grade(brandScore), pass: brandScore >= 75, detail: `${harmony.label} palette, ${uniqueHues}/12 hue buckets, Δ${primAccentDist} primary/accent separation.` },
      { name: "Typography system", score: hierarchyScore, grade: grade(hierarchyScore), pass: hierarchyScore >= 75, detail: `Scale ratios H1/H2 ${h1h2}, H2/H3 ${h2h3}, H3/body ${h3body}; body ${fs.body ?? 16}px.` },
      { name: "Data-viz readiness", score: Math.round(((statusOk ? 1 : 0) + (uniqueHues >= 3 ? 1 : 0) + (lightRange >= 55 ? 1 : 0) + (cbScore === 100 ? 1 : 0)) / 4 * 100), grade: grade(Math.round(((statusOk ? 1 : 0) + (uniqueHues >= 3 ? 1 : 0) + (lightRange >= 55 ? 1 : 0) + (cbScore === 100 ? 1 : 0)) / 4 * 100)), pass: statusOk && uniqueHues >= 3 && lightRange >= 55 && cbScore === 100, detail: `Checks if charts can encode categories without relying only on fragile hue differences.` },
    ];

    const quickWins = [
      !borderVisible ? `Increase border contrast: set border closer to ${data.colors.textSecondary}.` : null,
      !linkDistinct ? `Make links distinct from body text: use primary/accent instead of textPrimary.` : null,
      !statusOk ? `Separate status colors further; success/warning/danger should be visually distinct in charts and alerts.` : null,
      !goodHierarchy ? `Tune type scale to roughly H1/H2 1.25–1.8, H2/H3 1.15–1.6, H3/body ≥1.15.` : null,
      !bodyOk ? `Raise body text to at least 14px; 16px is safer for app UI.` : null,
      a11yScore < 80 ? `Fix failing WCAG pairs before shipping theme tokens to production.` : null,
    ].filter(Boolean);

    // Composite score (0-100)
    const composite = Math.round(
      a11yScore * 0.35 +
        harmony.score * 0.2 +
        cbScore * 0.15 +
        (statusOk ? 100 : 50) * 0.1 +
        (goodHierarchy ? 100 : 60) * 0.1 +
        (bodyOk && tapOk && borderVisible && linkDistinct && accentDistinct ? 100 : 70) * 0.1,
    );

    const analytics = {
      harmony,
      hueDiversity: uniqueHues,
      a11yScore,
      cbScore,
      composite,
      fontPairing,
      palette: palWithHsl,
      colorBlind: cbTests,
      statusDistance: statusDist,
      statusOk,
      avgSaturation: avgSat,
      lightnessRange: lightRange,
      hierarchy: { h1h2, h2h3, h3body, ok: goodHierarchy },
      bodyOk,
      bodySize: fs.body ?? 16,
      primAccentDist,
      accentDistinct,
      bgLuminance: bgLum,
      isDark,
      tapTarget: minTap,
      tapOk,
      borderVisible,
      linkDistinct,
      linkVsTextDist: linkVsText,
      apca,
      apcaScore,
      standards,
      quickWins,
      visualBalanceScore,
      hierarchyScore,
      interactionScore,
      brandScore,
      inclusiveScore,
      grades: {
        overall: grade(composite),
        accessibility: grade(a11yScore),
        apca: grade(apcaScore),
        brand: grade(brandScore),
        interaction: grade(interactionScore),
      },
    };

    let ai = "";
    if (key) {
      try {
        const gw = createLovableAiGatewayProvider(key);
        const result = await generateText({
          model: gw("google/gemini-3-flash-preview"),
          prompt: `You are a senior brand systems, accessibility, and product UI auditor. Respond in detailed GitHub-flavored markdown using these EXACT section headings:

### Vibe
2-3 sentences on mood, era, likely audience, and market positioning.

### Personality
- Five single-word adjectives separated by " · " (e.g. **Bold · Warm · Editorial · Precise · Premium**).

### Color story
3-4 sentences about the palette system, hierarchy, warmth/coolness, saturation, lightness range, and exact hexes.

### Typography
2-3 sentences on heading/body/mono pairing, hierarchy ratios, readability, and what it signals.

### Standards snapshot
- Bullet list covering WCAG 2.2, APCA, Apple HIG, Material Design color roles, Nielsen heuristics, and data-viz readiness. Include pass/fail/grade language.

### What works
- Five concrete bullets. Each cites a token, computed metric, or standard.

### What to fix
- Five concrete, actionable bullets. Each names the token to change and gives a target value or rule.

### Data and charts readiness
- 3 bullets on chart palette safety, semantic status colors, colorblind risks, and whether dashboards/graphs will be clear.

### Implementation notes
- 4 bullets for CSS/token implementation: surfaces, links, buttons, forms, borders, states, responsive scaling.

### Use this for
- Three example industries / product categories where this theme would shine.
- One industry to AVOID.

### Scores
- **Cohesion:** X/10
- **Accessibility:** X/10
- **Memorability:** X/10
- **Modernness:** X/10
- **Dashboard readiness:** X/10
- **Conversion UI readiness:** X/10

Keep total between 650 and 900 words. Do not add other sections, preambles, or closing remarks. Be opinionated and specific.

Theme tokens:
\`\`\`json
${JSON.stringify({ colors: data.colors, fonts: data.fonts, fontSizes: data.fontSizes, radius: data.radius, buttons: data.buttons }, null, 2)}
\`\`\`

Computed analytics:
- Palette harmony: ${harmony.label} (score ${harmony.score}/100)
- Hue diversity buckets: ${uniqueHues}/12
- Font pairing: ${fontPairing}
- A11y pass rate: ${a11yScore}%
- APCA score: ${apcaScore}%
- Brand cohesion score: ${brandScore}%
- Interaction affordance score: ${interactionScore}%
- Inclusive design score: ${inclusiveScore}%
- Quick wins: ${quickWins.length ? quickWins.join(" | ") : "No major quick wins detected."}

Standards:
${standards.map((s) => `- ${s.name}: ${s.grade} / ${s.score}% / ${s.pass ? "PASS" : "NEEDS WORK"}. ${s.detail}`).join("\n")}

APCA checks:
${apca.map((a) => `- ${a.name}: Lc ${a.lc} target ${a.target} (${a.pass ? "PASS" : "LOW"})`).join("\n")}

WCAG contrast (AA passes at 4.5):
${wcag.map((w) => `- ${w.name}: ${w.ratio}:1 (${w.passAAA ? "AAA" : w.passAA ? "AA" : "FAIL"})`).join("\n")}`,
        });
        ai = result.text;
      } catch (e: any) {
        ai = `_AI critique unavailable: ${e?.message ?? "error"}_`;
      }
    } else {
      ai = "_LOVABLE_API_KEY not configured._";
    }

    return { wcag, critique: ai, analytics };
  });