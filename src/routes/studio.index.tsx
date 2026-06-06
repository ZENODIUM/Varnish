import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { extractTheme, scrapePage, aiReskinCss } from "@/lib/firecrawl.functions";
import { auditTheme } from "@/lib/audit.functions";
import { findTwins } from "@/lib/brand-twins";
import {
  DEFAULT_TOKENS,
  POPULAR_FONTS,
  tokensToCss,
  type ThemeTokens,
} from "@/lib/theme-tokens";

export const Route = createFileRoute("/studio/")({
  head: () => ({
    meta: [
      { title: "UI Clone — Steal any site's theme" },
      { name: "description", content: "Extract a website's theme with Firecrawl and tweak it live." },
      { property: "og:title", content: "UI Clone" },
      { property: "og:description", content: "Extract a website's theme with Firecrawl and tweak it live." },
    ],
  }),
  component: Index,
});

function Index() {
  const [sourceUrl, setSourceUrl] = useState("https://stripe.com");
  const [tokens, setTokens] = useState<ThemeTokens>(DEFAULT_TOKENS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logo, setLogo] = useState<string | undefined>();
  const [rawBranding, setRawBranding] = useState<any>(null);
  const [tab, setTab] = useState<"edit" | "audit" | "twins" | "source" | "raw">("edit");
  const [audit, setAudit] = useState<{ wcag: any[]; critique: string; analytics: any } | null>(null);
  const [auditing, setAuditing] = useState(false);
  const [tryUrl, setTryUrl] = useState("");
  const [trying, setTrying] = useState(false);
  const [reskinning, setReskinning] = useState(false);
  const [previewMode, setPreviewMode] = useState<"demo" | "custom">("demo");
  const [customTitle, setCustomTitle] = useState<string | undefined>();
  const [sourceCss, setSourceCss] = useState<string[]>([]);
  const [stylesheets, setStylesheets] = useState<string[]>([]);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const readyRef = useRef(false);
  const extract = useServerFn(extractTheme);
  const runAudit = useServerFn(auditTheme);
  const scrape = useServerFn(scrapePage);
  const reskin = useServerFn(aiReskinCss);

  const twins = useMemo(
    () => findTwins(tokens.colors.primary, tokens.colors.background, 5),
    [tokens.colors.primary, tokens.colors.background],
  );

  const css = useMemo(() => tokensToCss(tokens), [tokens]);
  const fontFamilies = useMemo(() => {
    const set = new Set<string>(POPULAR_FONTS);
    set.add(tokens.fonts.heading);
    set.add(tokens.fonts.body);
    return Array.from(set);
  }, [tokens.fonts.heading, tokens.fonts.body]);

  // Listen for preview ready
  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (e.data?.type === "preview-ready") {
        readyRef.current = true;
        post();
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const post = () => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        type: "apply-tokens",
        css,
        fontHeading: tokens.fonts.heading,
        fontBody: tokens.fonts.body,
        fontMono: tokens.fonts.mono,
      },
      "*",
    );
  };

  useEffect(() => {
    if (readyRef.current) post();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [css, tokens.fonts.heading, tokens.fonts.body, tokens.fonts.mono]);

  const handleExtract = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await extract({ data: { url: sourceUrl } });
      setTokens(res.tokens);
      setLogo(res.logo ?? res.tokens.images.logo);
      setRawBranding(res.raw);
      setAudit(null);
    } catch (e: any) {
      setError(e?.message ?? "Failed to extract theme");
    } finally {
      setLoading(false);
    }
  };

  const set = <K extends keyof ThemeTokens["colors"]>(k: K, v: string) =>
    setTokens((t) => ({ ...t, colors: { ...t.colors, [k]: v } }));
  const setSize = (k: keyof ThemeTokens["fontSizes"], v: number) =>
    setTokens((t) => ({ ...t, fontSizes: { ...t.fontSizes, [k]: v } }));
  const setWeight = (k: keyof ThemeTokens["fontWeights"], v: number) =>
    setTokens((t) => ({ ...t, fontWeights: { ...t.fontWeights, [k]: v } }));
  const setBtn = (
    which: "primary" | "secondary",
    field: "bg" | "text" | "radius",
    v: string | number,
  ) =>
    setTokens((t) => ({
      ...t,
      buttons: { ...t.buttons, [which]: { ...t.buttons[which], [field]: v } },
    }));

  const copyCss = () => navigator.clipboard.writeText(css);

  const downloadCss = () => {
    const blob = new Blob([css], { type: "text/css" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "theme.css";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAudit = async () => {
    setAuditing(true);
    try {
      const r = await runAudit({ data: tokens });
      setAudit(r);
    } catch (e: any) {
      setError(e?.message ?? "Audit failed");
    } finally {
      setAuditing(false);
    }
  };

  const handleTryOn = async () => {
    if (!tryUrl) return;
    setTrying(true);
    setError(null);
    try {
      const r = await scrape({ data: { url: tryUrl } });
      setCustomTitle(r.title);
      setSourceCss(r.sourceCss);
      setStylesheets(r.stylesheets);
      setPreviewMode("custom");
      const win = iframeRef.current?.contentWindow;
      win?.postMessage(
        {
          type: "set-content",
          mode: "custom",
          html: r.html,
          sourceCss: r.sourceCss,
          stylesheets: r.stylesheets,
          bodyClass: r.bodyClass,
        },
        "*",
      );
      // re-apply tokens after content swap
      setTimeout(() => post(), 50);
      // Ask AI to generate a structure-aware re-skin stylesheet
      setReskinning(true);
      try {
        const rs = await reskin({ data: { html: r.html, tokens, sourceCss: r.sourceCss, stylesheets: r.stylesheets, targetScheme: r.targetScheme } });
        win?.postMessage({ type: "apply-reskin-css", css: rs.css }, "*");
      } finally {
        setReskinning(false);
      }
    } catch (e: any) {
      setError(e?.message ?? "Failed to load site");
    } finally {
      setTrying(false);
    }
  };

  const backToDemo = () => {
    setPreviewMode("demo");
    const win = iframeRef.current?.contentWindow;
    win?.postMessage({ type: "set-content", mode: "demo" }, "*");
    setTimeout(() => post(), 50);
  };

  return (
    <div className="h-screen w-full flex flex-col bg-background text-foreground">
      {/* Top bar */}
      <header className="border-b px-4 py-3 space-y-2">
        <div className="flex items-center gap-3 flex-wrap">
          <Link to="/" className="font-bold tracking-tight text-lg mr-2 shrink-0">
            Varnish
          </Link>
          <div className="flex items-center gap-2 flex-1 min-w-[260px]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground w-12 text-right">Steal</span>
            <input
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://stripe.com"
              className="flex-1 px-3 py-2 rounded-md border bg-background text-sm"
            />
            <button
              onClick={handleExtract}
              disabled={loading}
              className="px-3 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50 shrink-0"
            >
              {loading ? "Extracting…" : "Extract theme"}
            </button>
          </div>
          {logo && (
            <img src={logo} alt="logo" className="h-8 w-8 rounded object-contain bg-muted p-1" />
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-1 min-w-[260px]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground w-12 text-right">Try on</span>
            <input
              value={tryUrl}
              onChange={(e) => setTryUrl(e.target.value)}
              placeholder="paste any URL to re-skin it live"
              className="flex-1 px-3 py-2 rounded-md border bg-background text-sm"
            />
            <button
              onClick={handleTryOn}
              disabled={trying || !tryUrl}
              className="px-3 py-2 rounded-md border text-sm font-medium disabled:opacity-50 shrink-0"
            >
              {trying ? "Loading…" : reskinning ? "AI re-skin…" : "Apply theme"}
            </button>
            {previewMode === "custom" && (
              <button onClick={backToDemo} className="px-3 py-2 rounded-md border text-sm shrink-0">
                Demo
              </button>
            )}
          </div>
          {previewMode === "custom" && customTitle && (
            <span className="text-xs text-muted-foreground truncate">
              {reskinning ? "AI restyling: " : "Re-skinning: "}
              <span className="text-foreground">{customTitle}</span>
            </span>
          )}
        </div>
      </header>

      {error && (
        <div className="px-4 py-2 bg-destructive/10 text-destructive text-sm border-b">
          {error}
        </div>
      )}

      <div className="flex-1 flex min-h-0">
        {/* Token editor */}
        <aside className="w-96 border-r overflow-y-auto shrink-0 flex flex-col">
          <div className="flex border-b sticky top-0 bg-background z-10">
            {(["edit", "audit", "twins", "source", "raw"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 px-2 py-2.5 text-xs font-medium capitalize border-b-2 transition-colors ${
                  tab === t
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {t === "twins" ? "Twins" : t === "source" ? "CSS" : t === "raw" ? "Raw" : t}
              </button>
            ))}
          </div>

          {tab === "edit" && (
          <div className="p-4 space-y-6">
          <Section title="Colors">
            {(
              [
                ["primary", "Primary"],
                ["secondary", "Secondary"],
                ["accent", "Accent"],
                ["background", "Background"],
                ["surface", "Surface"],
                ["border", "Border"],
                ["textPrimary", "Text"],
                ["textSecondary", "Muted text"],
                ["success", "Success"],
                ["warning", "Warning"],
                ["danger", "Danger"],
              ] as const
            ).map(([k, label]) => (
              <ColorRow
                key={k}
                label={label}
                value={tokens.colors[k]}
                onChange={(v) => set(k, v)}
              />
            ))}
          </Section>

          <Section title="Typography">
            <FontRow
              label="Heading font"
              value={tokens.fonts.heading}
              options={fontFamilies}
              onChange={(v) =>
                setTokens((t) => ({ ...t, fonts: { ...t.fonts, heading: v } }))
              }
            />
            <FontRow
              label="Body font"
              value={tokens.fonts.body}
              options={fontFamilies}
              onChange={(v) =>
                setTokens((t) => ({ ...t, fonts: { ...t.fonts, body: v } }))
              }
            />
            <FontRow
              label="Mono font"
              value={tokens.fonts.mono}
              options={fontFamilies}
              onChange={(v) =>
                setTokens((t) => ({ ...t, fonts: { ...t.fonts, mono: v } }))
              }
            />
          </Section>

          <Section title="Font sizes">
            <SliderRow label="H1" value={tokens.fontSizes.h1} min={20} max={96} unit="px" onChange={(v) => setSize("h1", v)} />
            <SliderRow label="H2" value={tokens.fontSizes.h2} min={18} max={72} unit="px" onChange={(v) => setSize("h2", v)} />
            <SliderRow label="H3" value={tokens.fontSizes.h3} min={14} max={48} unit="px" onChange={(v) => setSize("h3", v)} />
            <SliderRow label="Body" value={tokens.fontSizes.body} min={12} max={22} unit="px" onChange={(v) => setSize("body", v)} />
            <SliderRow label="Small" value={tokens.fontSizes.small} min={10} max={18} unit="px" onChange={(v) => setSize("small", v)} />
          </Section>

          <Section title="Font weights">
            <SliderRow label="Regular" value={tokens.fontWeights.regular} min={100} max={900} unit="" onChange={(v) => setWeight("regular", v)} />
            <SliderRow label="Medium" value={tokens.fontWeights.medium} min={100} max={900} unit="" onChange={(v) => setWeight("medium", v)} />
            <SliderRow label="Bold" value={tokens.fontWeights.bold} min={100} max={900} unit="" onChange={(v) => setWeight("bold", v)} />
          </Section>

          <Section title="Spacing & shape">
            <SliderRow
              label="Border radius"
              value={tokens.radius}
              min={0}
              max={32}
              unit="px"
              onChange={(v) => setTokens((t) => ({ ...t, radius: v }))}
            />
            <SliderRow
              label="Base unit"
              value={tokens.baseUnit}
              min={2}
              max={16}
              unit="px"
              onChange={(v) => setTokens((t) => ({ ...t, baseUnit: v }))}
            />
          </Section>

          <Section title="Effects">
            <SliderRow label="Shadow depth" value={tokens.effects.shadow} min={0} max={6} unit="" onChange={(v) => setTokens((t) => ({ ...t, effects: { ...t.effects, shadow: v } }))} />
            <SliderRow label="Line height ×100" value={Math.round(tokens.effects.lineHeight * 100)} min={100} max={200} unit="" onChange={(v) => setTokens((t) => ({ ...t, effects: { ...t.effects, lineHeight: v / 100 } }))} />
            <SliderRow label="Letter spacing" value={tokens.effects.letterSpacing} min={-80} max={80} unit="‰em" onChange={(v) => setTokens((t) => ({ ...t, effects: { ...t.effects, letterSpacing: v } }))} />
            <SliderRow label="Gradient angle" value={tokens.effects.gradientAngle} min={0} max={360} unit="°" onChange={(v) => setTokens((t) => ({ ...t, effects: { ...t.effects, gradientAngle: v } }))} />
            <ColorRow label="Link color" value={tokens.effects.link} onChange={(v) => setTokens((t) => ({ ...t, effects: { ...t.effects, link: v } }))} />
          </Section>

          <Section title="Primary button">
            <ColorRow label="Background" value={tokens.buttons.primary.bg} onChange={(v) => setBtn("primary", "bg", v)} />
            <ColorRow label="Text" value={tokens.buttons.primary.text} onChange={(v) => setBtn("primary", "text", v)} />
            <SliderRow label="Radius" value={tokens.buttons.primary.radius} min={0} max={32} unit="px" onChange={(v) => setBtn("primary", "radius", v)} />
          </Section>

          <Section title="Secondary button">
            <ColorRow label="Background" value={tokens.buttons.secondary.bg} onChange={(v) => setBtn("secondary", "bg", v)} />
            <ColorRow label="Text" value={tokens.buttons.secondary.text} onChange={(v) => setBtn("secondary", "text", v)} />
            <SliderRow label="Radius" value={tokens.buttons.secondary.radius} min={0} max={32} unit="px" onChange={(v) => setBtn("secondary", "radius", v)} />
          </Section>

          <div className="grid grid-cols-3 gap-2 pt-2">
            <button
              onClick={() => setTokens(DEFAULT_TOKENS)}
              className="px-3 py-2 rounded-md border text-sm"
            >
              Reset
            </button>
            <button
              onClick={copyCss}
              className="px-3 py-2 rounded-md border text-sm"
            >
              Copy
            </button>
            <button
              onClick={downloadCss}
              className="px-3 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium"
            >
              Download
            </button>
          </div>
          </div>
          )}

          {tab === "audit" && (
            <div className="p-4 space-y-4">
              <button
                onClick={handleAudit}
                disabled={auditing}
                className="w-full px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
              >
                {auditing ? "Analyzing…" : audit ? "Re-run audit" : "Run AI audit"}
              </button>
              {audit && (
                <>
                  <Section title="Scorecard">
                    <div className="grid grid-cols-2 gap-2">
                      <ScoreCard label="Overall" value={audit.analytics.composite} suffix="/100" tone={audit.analytics.composite >= 75 ? "good" : audit.analytics.composite >= 50 ? "warn" : "bad"} />
                      <ScoreCard label="A11y pass" value={audit.analytics.a11yScore} suffix="%" tone={audit.analytics.a11yScore >= 75 ? "good" : audit.analytics.a11yScore >= 50 ? "warn" : "bad"} />
                      <ScoreCard label="Harmony" value={audit.analytics.harmony.score} suffix="/100" tone={audit.analytics.harmony.score >= 70 ? "good" : audit.analytics.harmony.score >= 40 ? "warn" : "bad"} />
                      <ScoreCard label="Colorblind" value={audit.analytics.cbScore} suffix="%" tone={audit.analytics.cbScore >= 66 ? "good" : audit.analytics.cbScore >= 33 ? "warn" : "bad"} />
                      <ScoreCard label="Hue range" value={audit.analytics.hueDiversity} suffix="/12" tone="neutral" />
                      <ScoreCard label="Avg sat." value={audit.analytics.avgSaturation} suffix="%" tone="neutral" />
                      <ScoreCard label="Light range" value={audit.analytics.lightnessRange} suffix="%" tone="neutral" />
                      <ScoreCard label="Pairing" value={audit.analytics.fontPairing === "paired" ? "2" : "1"} suffix=" font" tone="neutral" />
                      <ScoreCard label="Mode" value={audit.analytics.isDark ? "Dark" : "Light"} tone="neutral" />
                      <ScoreCard label="APCA" value={audit.analytics.apcaScore} suffix="%" tone={audit.analytics.apcaScore >= 75 ? "good" : audit.analytics.apcaScore >= 50 ? "warn" : "bad"} />
                      <ScoreCard label="Brand" value={audit.analytics.brandScore} suffix="%" tone={audit.analytics.brandScore >= 75 ? "good" : audit.analytics.brandScore >= 50 ? "warn" : "bad"} />
                      <ScoreCard label="Interaction" value={audit.analytics.interactionScore} suffix="%" tone={audit.analytics.interactionScore >= 75 ? "good" : audit.analytics.interactionScore >= 50 ? "warn" : "bad"} />
                      <ScoreCard label="Grade" value={audit.analytics.grades.overall} tone={audit.analytics.composite >= 75 ? "good" : audit.analytics.composite >= 50 ? "warn" : "bad"} />
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Palette type: <span className="font-medium text-foreground capitalize">{audit.analytics.harmony.label}</span>
                    </div>
                  </Section>

                  <Section title="Standards matrix">
                    <AuditRadar analytics={audit.analytics} />
                    <div className="space-y-2">
                      {audit.analytics.standards.map((s: any) => (
                        <StandardRow key={s.name} item={s} />
                      ))}
                    </div>
                  </Section>

                  {audit.analytics.quickWins.length > 0 && (
                    <Section title="Quick wins">
                      <ul className="space-y-1.5 text-xs list-disc pl-4">
                        {audit.analytics.quickWins.map((q: string, i: number) => (
                          <li key={i}>{q}</li>
                        ))}
                      </ul>
                    </Section>
                  )}

                  <Section title="WCAG contrast">
                    {audit.wcag.map((c) => (
                      <ContrastBar key={c.name} name={c.name} ratio={c.ratio} passAA={c.passAA} passAAA={c.passAAA} />
                    ))}
                  </Section>

                  <Section title="APCA perceptual contrast">
                    <div className="space-y-2">
                      {audit.analytics.apca.map((a: any) => (
                        <ApcaRow key={a.name} item={a} />
                      ))}
                    </div>
                  </Section>

                  <Section title="Color blindness">
                    <div className="space-y-2">
                      {audit.analytics.colorBlind.map((c: any) => (
                        <div key={c.kind} className="flex items-center gap-2 text-xs">
                          <span className="capitalize w-24 text-muted-foreground">{c.kind}</span>
                          <span className="w-5 h-5 rounded border" style={{ background: c.simPrim }} />
                          <span className="w-5 h-5 rounded border" style={{ background: c.simBg }} />
                          <span className="font-mono flex-1">{c.ratio}:1</span>
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${c.pass ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
                            {c.pass ? "OK" : "LOW"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </Section>

                  <Section title="Heuristic checks">
                    <Check label="Body text ≥ 14px" pass={audit.analytics.bodyOk} note={`${audit.analytics.bodySize}px`} />
                    <Check label="Heading hierarchy" pass={audit.analytics.hierarchy.ok} note={`H1/H2 ${audit.analytics.hierarchy.h1h2} · H2/H3 ${audit.analytics.hierarchy.h2h3}`} />
                    <Check label="Accent distinct from primary" pass={audit.analytics.accentDistinct} note={`Δ${audit.analytics.primAccentDist}`} />
                    <Check label="Link distinct from text" pass={audit.analytics.linkDistinct} note={`Δ${audit.analytics.linkVsTextDist}`} />
                    <Check label="Status colors separable" pass={audit.analytics.statusOk} note={audit.analytics.statusDistance.map((s: any) => `${s.name}:${s.dist}`).join(" ")} />
                    <Check label="Borders visible" pass={audit.analytics.borderVisible} />
                    <Check label="Tap targets ≥ 40px" pass={audit.analytics.tapOk} note={`~${audit.analytics.tapTarget}px`} />
                  </Section>

                  <Section title="Color hue wheel">
                    <HueWheel palette={audit.analytics.palette} />
                  </Section>

                  <Section title="AI critique">
                    <div className="critique text-sm leading-relaxed text-foreground/90">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{audit.critique}</ReactMarkdown>
                      <style>{`
                        .critique h1,.critique h2,.critique h3{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:hsl(var(--muted-foreground));margin:14px 0 6px;font-weight:600}
                        .critique h3:first-child{margin-top:0}
                        .critique p{margin:6px 0}
                        .critique ul{margin:6px 0;padding-left:18px;list-style:disc}
                        .critique li{margin:3px 0}
                        .critique strong{color:hsl(var(--foreground));font-weight:600}
                        .critique code{font-size:11px;background:hsl(var(--muted));padding:1px 5px;border-radius:4px}
                        .critique hr{margin:10px 0;border-color:hsl(var(--border))}
                      `}</style>
                    </div>
                  </Section>
                </>
              )}
              {!audit && !auditing && (
                <p className="text-sm text-muted-foreground">
                  Run a full audit: WCAG contrast bars, palette harmony, hue diversity, font pairing, plus a detailed AI critique with scores.
                </p>
              )}
            </div>
          )}

          {tab === "twins" && (
            <div className="p-4 space-y-3">
              <p className="text-xs text-muted-foreground">
                Brands with the closest visual DNA to your current theme (OKLCH perceptual distance).
              </p>
              {twins.map((t) => (
                <a
                  key={t.name}
                  href={t.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 p-3 rounded-md border hover:bg-muted transition-colors"
                >
                  <div className="flex gap-1">
                    <span
                      className="w-6 h-6 rounded border"
                      style={{ background: t.primary }}
                    />
                    <span
                      className="w-6 h-6 rounded border"
                      style={{ background: t.bg }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm">{t.name}</div>
                    <div className="text-[11px] text-muted-foreground truncate">
                      {t.tags.join(" · ")}
                    </div>
                  </div>
                  <div className="text-[10px] font-mono text-muted-foreground">
                    Δ{Math.round(t.score)}
                  </div>
                </a>
              ))}
            </div>
          )}

          {tab === "source" && (
            <div className="p-4 space-y-4">
              {previewMode !== "custom" && sourceCss.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Use <span className="font-medium text-foreground">Try on</span> in the header to load a real page; its raw stylesheets and inline CSS appear here.
                </p>
              )}
              {stylesheets.length > 0 && (
                <Section title={`External stylesheets (${stylesheets.length})`}>
                  <ul className="space-y-1 text-xs">
                    {stylesheets.map((s, i) => (
                      <li key={i} className="truncate">
                        <a href={s} target="_blank" rel="noreferrer" className="text-primary hover:underline font-mono">
                          {s}
                        </a>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}
              {sourceCss.length > 0 && (
                <Section title={`Inline <style> blocks (${sourceCss.length})`}>
                  {sourceCss.map((css, i) => (
                    <details key={i} className="border rounded">
                      <summary className="text-xs px-2 py-1.5 cursor-pointer bg-muted/50 font-mono">
                        block #{i + 1} · {css.length} chars
                      </summary>
                      <pre className="text-[10px] font-mono p-2 overflow-auto max-h-60 bg-background">
                        {css}
                      </pre>
                    </details>
                  ))}
                </Section>
              )}
            </div>
          )}

          {tab === "raw" && (
            <div className="p-4 space-y-3">
              {!rawBranding && (
                <p className="text-sm text-muted-foreground">
                  Extract a site to see every field Firecrawl's <span className="font-mono text-foreground">branding</span> endpoint returned.
                </p>
              )}
              {rawBranding && <RawBranding data={rawBranding} />}
            </div>
          )}
        </aside>

        {/* Preview */}
        <main className="flex-1 bg-muted p-4 min-w-0">
          <div className="h-full w-full rounded-lg overflow-hidden border bg-white shadow-sm">
            <iframe
              ref={iframeRef}
              src="/api/public/demo-preview"
              title="Preview"
              className="w-full h-full border-0"
            />
          </div>
        </main>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h3>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function ColorRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const colorInputValue = /^#[0-9a-f]{6}$/i.test(value) ? value : "#ffffff";
  return (
    <div className="flex items-center gap-2">
      <label className="text-sm flex-1">{label}</label>
      <input
        type="color"
        value={colorInputValue}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 w-10 rounded border cursor-pointer bg-transparent"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-20 px-2 py-1 text-xs font-mono rounded border bg-background"
      />
    </div>
  );
}

function FontRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-2 py-1.5 text-sm rounded border bg-background"
      >
        {options.map((f) => (
          <option key={f} value={f}>
            {f}
          </option>
        ))}
      </select>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="text-muted-foreground font-mono text-xs">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary"
      />
    </div>
  );
}

function ScoreCard({
  label,
  value,
  suffix,
  tone,
}: {
  label: string;
  value: number | string;
  suffix?: string;
  tone: "good" | "warn" | "bad" | "neutral";
}) {
  const toneClass = {
    good: "text-green-600 bg-green-50 border-green-200 dark:bg-green-950/30 dark:border-green-900",
    warn: "text-yellow-600 bg-yellow-50 border-yellow-200 dark:bg-yellow-950/30 dark:border-yellow-900",
    bad: "text-red-600 bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-900",
    neutral: "text-foreground bg-muted/50 border-border",
  }[tone];
  return (
    <div className={`p-2.5 rounded-md border ${toneClass}`}>
      <div className="text-[10px] uppercase tracking-wider opacity-70">{label}</div>
      <div className="text-xl font-bold leading-tight mt-0.5">
        {value}
        <span className="text-xs font-normal opacity-70">{suffix}</span>
      </div>
    </div>
  );
}

function Check({ label, pass, note }: { label: string; pass: boolean; note?: string }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${pass ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
        {pass ? "✓" : "!"}
      </span>
      <span className="flex-1">{label}</span>
      {note && <span className="font-mono text-[10px] text-muted-foreground truncate max-w-[140px]">{note}</span>}
    </div>
  );
}

function StandardRow({ item }: { item: { name: string; score: number; grade: string; pass: boolean; detail: string } }) {
  return (
    <div className="rounded-md border p-2.5 text-xs space-y-1 bg-background">
      <div className="flex items-center gap-2">
        <span className={`inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ${item.pass ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}>
          {item.grade}
        </span>
        <span className="font-medium flex-1">{item.name}</span>
        <span className="font-mono text-muted-foreground">{item.score}%</span>
      </div>
      <p className="text-[11px] text-muted-foreground leading-relaxed">{item.detail}</p>
    </div>
  );
}

function ApcaRow({ item }: { item: { name: string; lc: number; target: number; pass: boolean } }) {
  const pct = Math.min(100, Math.round((item.lc / Math.max(item.target, 1)) * 100));
  return (
    <div className="space-y-1 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="capitalize text-muted-foreground">{item.name}</span>
        <span className="font-mono">Lc {item.lc} / {item.target}</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <div className={`h-full ${item.pass ? "bg-green-500" : "bg-yellow-500"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function AuditRadar({ analytics }: { analytics: any }) {
  const metrics = [
    { label: "A11y", value: analytics.a11yScore },
    { label: "APCA", value: analytics.apcaScore },
    { label: "Brand", value: analytics.brandScore },
    { label: "UX", value: analytics.interactionScore },
    { label: "Type", value: analytics.hierarchyScore },
  ];
  const size = 180;
  const cx = size / 2;
  const cy = size / 2;
  const r = 62;
  const points = metrics
    .map((m, i) => {
      const a = ((i / metrics.length) * Math.PI * 2) - Math.PI / 2;
      const rr = r * (Math.max(0, Math.min(100, m.value)) / 100);
      return `${cx + Math.cos(a) * rr},${cy + Math.sin(a) * rr}`;
    })
    .join(" ");
  return (
    <div className="rounded-md border bg-muted/30 p-2 flex items-center gap-3">
      <svg width={size} height={size} className="shrink-0">
        {[0.33, 0.66, 1].map((scale) => (
          <polygon
            key={scale}
            points={metrics.map((_, i) => {
              const a = ((i / metrics.length) * Math.PI * 2) - Math.PI / 2;
              return `${cx + Math.cos(a) * r * scale},${cy + Math.sin(a) * r * scale}`;
            }).join(" ")}
            fill="none"
            stroke="currentColor"
            className="text-border"
          />
        ))}
        {metrics.map((m, i) => {
          const a = ((i / metrics.length) * Math.PI * 2) - Math.PI / 2;
          return (
            <text key={m.label} x={cx + Math.cos(a) * (r + 18)} y={cy + Math.sin(a) * (r + 18)} textAnchor="middle" dominantBaseline="middle" fontSize="10" className="fill-muted-foreground">
              {m.label}
            </text>
          );
        })}
        <polygon points={points} fill="hsl(var(--primary) / .22)" stroke="hsl(var(--primary))" strokeWidth="2" />
      </svg>
      <div className="min-w-0 space-y-1 text-[11px] text-muted-foreground">
        {metrics.map((m) => (
          <div key={m.label} className="flex justify-between gap-3">
            <span>{m.label}</span>
            <span className="font-mono text-foreground">{m.value}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function RawBranding({ data }: { data: any }) {
  const entries = Object.entries(data ?? {});
  return (
    <div className="space-y-3">
      {entries.map(([key, val]) => (
        <details key={key} open className="border rounded-md">
          <summary className="cursor-pointer px-2 py-1.5 text-xs font-semibold uppercase tracking-wider bg-muted/40">
            {key}
          </summary>
          <div className="p-2">
            <RawValue value={val} />
          </div>
        </details>
      ))}
    </div>
  );
}

function RawValue({ value }: { value: any }) {
  if (value == null) return <span className="text-xs text-muted-foreground italic">null</span>;
  if (typeof value === "string") {
    const isUrl = /^https?:\/\//.test(value);
    const isColor = /^#[0-9a-f]{3,8}$/i.test(value);
    if (isColor) {
      return (
        <div className="flex items-center gap-2 text-xs">
          <span className="w-5 h-5 rounded border shrink-0" style={{ background: value }} />
          <span className="font-mono">{value}</span>
        </div>
      );
    }
    if (isUrl && /\.(svg|png|jpe?g|webp|ico|gif)$/i.test(value)) {
      return (
        <div className="flex items-center gap-2">
          <img src={value} alt="" className="h-10 w-10 object-contain bg-muted rounded p-1" />
          <a href={value} target="_blank" rel="noreferrer" className="text-[11px] font-mono text-primary hover:underline break-all">{value}</a>
        </div>
      );
    }
    if (isUrl) {
      return <a href={value} target="_blank" rel="noreferrer" className="text-xs font-mono text-primary hover:underline break-all">{value}</a>;
    }
    return <div className="text-xs font-mono break-all">{value}</div>;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return <span className="text-xs font-mono">{String(value)}</span>;
  }
  if (Array.isArray(value)) {
    return (
      <div className="space-y-1">
        {value.map((v, i) => (
          <div key={i} className="border-l-2 border-border pl-2">
            <RawValue value={v} />
          </div>
        ))}
      </div>
    );
  }
  // object
  return (
    <div className="space-y-1.5">
      {Object.entries(value).map(([k, v]) => (
        <div key={k} className="grid grid-cols-[80px_1fr] gap-2 items-start">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground pt-0.5">{k}</span>
          <div className="min-w-0">
            <RawValue value={v} />
          </div>
        </div>
      ))}
    </div>
  );
}

function ContrastBar({
  name,
  ratio,
  passAA,
  passAAA,
}: {
  name: string;
  ratio: number;
  passAA: boolean;
  passAAA: boolean;
}) {
  // Scale: 1:1 to 21:1
  const pct = Math.min(100, (Math.log(ratio) / Math.log(21)) * 100);
  const color = passAAA ? "bg-green-500" : passAA ? "bg-yellow-500" : "bg-red-500";
  const badge = passAAA ? "AAA" : passAA ? "AA" : "FAIL";
  const badgeBg = passAAA
    ? "bg-green-100 text-green-800"
    : passAA
      ? "bg-yellow-100 text-yellow-800"
      : "bg-red-100 text-red-800";
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="capitalize text-muted-foreground">
          {name.replace(/([A-Z])/g, " $1").toLowerCase()}
        </span>
        <div className="flex items-center gap-2">
          <span className="font-mono">{ratio}:1</span>
          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${badgeBg}`}>{badge}</span>
        </div>
      </div>
      <div className="relative h-1.5 rounded-full bg-muted overflow-hidden">
        <div className={`absolute inset-y-0 left-0 ${color} transition-all`} style={{ width: `${pct}%` }} />
        {/* AA threshold marker at log(4.5)/log(21) ≈ 49% */}
        <div className="absolute inset-y-0 w-px bg-foreground/40" style={{ left: "49.4%" }} />
        {/* AAA marker at log(7)/log(21) ≈ 64% */}
        <div className="absolute inset-y-0 w-px bg-foreground/40" style={{ left: "63.9%" }} />
      </div>
    </div>
  );
}

function HueWheel({
  palette,
}: {
  palette: Array<{ name: string; hex: string; h: number; s: number; l: number }>;
}) {
  const size = 180;
  const r = size / 2 - 14;
  const cx = size / 2;
  const cy = size / 2;
  return (
    <div className="flex flex-col items-center gap-2">
      <svg width={size} height={size} className="shrink-0">
        <defs>
          <radialGradient id="wheel">
            <stop offset="0%" stopColor="hsl(0 0% 100%)" />
            <stop offset="100%" stopColor="hsl(0 0% 100% / 0)" />
          </radialGradient>
        </defs>
        {/* hue ring */}
        {Array.from({ length: 36 }).map((_, i) => {
          const a = (i * 10 * Math.PI) / 180;
          const x1 = cx + Math.cos(a) * (r - 6);
          const y1 = cy + Math.sin(a) * (r - 6);
          const x2 = cx + Math.cos(a) * (r + 6);
          const y2 = cy + Math.sin(a) * (r + 6);
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={`hsl(${i * 10} 70% 55%)`}
              strokeWidth={3}
              strokeLinecap="round"
            />
          );
        })}
        {/* palette dots */}
        {palette.map((p, i) => {
          if (p.s < 5) return null;
          const a = ((p.h - 90) * Math.PI) / 180;
          const dist = (p.l / 100) * (r - 18);
          const x = cx + Math.cos(a) * dist;
          const y = cy + Math.sin(a) * dist;
          return (
            <g key={i}>
              <circle cx={x} cy={y} r={7} fill={p.hex} stroke="white" strokeWidth={2} />
            </g>
          );
        })}
        <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" className="fill-muted-foreground" fontSize="9">
          hue / light
        </text>
      </svg>
      <div className="grid grid-cols-3 gap-1 w-full text-[10px]">
        {palette.map((p) => (
          <div key={p.name} className="flex items-center gap-1 truncate">
            <span className="w-2.5 h-2.5 rounded-sm border shrink-0" style={{ background: p.hex }} />
            <span className="text-muted-foreground capitalize truncate">{p.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
