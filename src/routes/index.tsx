import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Varnish — Extract, audit & apply any website's theme" },
      { name: "description", content: "Varnish pulls colors, typography and UI tokens from any site, runs deep accessibility audits, and lets you re-skin live pages with AI." },
      { property: "og:title", content: "Varnish" },
      { property: "og:description", content: "Extract, audit & apply any website's theme in seconds." },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  const [demoUrl, setDemoUrl] = useState("https://stripe.com");

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Nav */}
      <nav className="border-b px-6 py-4 flex items-center justify-between">
        <div className="font-bold tracking-tight text-xl">Varnish</div>
        <div className="flex items-center gap-4">
          <a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Features</a>
          <Link to="/studio" className="text-sm font-medium px-4 py-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
            Open Studio
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="px-6 py-20 max-w-5xl mx-auto text-center">
        <h1 className="text-5xl md:text-6xl font-bold tracking-tight leading-tight">
          Steal any site's <span className="text-primary">theme</span>.
          <br />
          Make it <span className="text-primary">better</span>.
        </h1>
        <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          Varnish extracts colors, typography and UI tokens from any website, runs deep accessibility audits, and lets you re-skin live pages with AI — all in one click.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/studio"
            className="px-6 py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors"
          >
            Launch Studio
          </Link>
          <a
            href="#how-it-works"
            className="px-6 py-3 rounded-lg border font-medium hover:bg-muted transition-colors"
          >
            How it works
          </a>
        </div>

        {/* Mini demo input */}
        <div className="mt-14 max-w-xl mx-auto">
          <div className="flex items-center gap-2 rounded-lg border p-2 bg-card shadow-sm">
            <input
              value={demoUrl}
              onChange={(e) => setDemoUrl(e.target.value)}
              className="flex-1 bg-transparent px-3 py-2 text-sm outline-none"
              placeholder="https://example.com"
            />
            <Link
              to="/studio"
              className="px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium shrink-0"
            >
              Extract
            </Link>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Paste any URL, hit Extract, and watch the magic happen.</p>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="px-6 py-16 border-t bg-muted/30">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl font-semibold text-center mb-12">What Varnish does</h2>
          <div className="grid md:grid-cols-3 gap-6">
            <FeatureCard
              title="Theme Extraction"
              description="Pulls complete design tokens — colors, fonts, spacing, shadows — from any live website using Firecrawl."
            />
            <FeatureCard
              title="Deep Audit"
              description="WCAG 2.2, APCA, colorblind simulation, hue diversity, font pairing and heuristic checks with radar charts."
            />
            <FeatureCard
              title="AI Re-skin"
              description="Intelligently applies your extracted theme onto any other website while preserving layout and dark/light mode."
            />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="px-6 py-16 border-t">
        <div className="max-w-4xl mx-auto space-y-8">
          <h2 className="text-2xl font-semibold text-center mb-10">How it works</h2>
          <Step number={1} title="Paste a URL" description="Drop in any website you love. Varnish scrapes its CSS, variables and computed styles." />
          <Step number={2} title="Extract tokens" description="Colors, typography, spacing, buttons, borders — all decoded into editable tokens." />
          <Step number={3} title="Audit & improve" description="Run a full AI-powered audit. See contrast bars, radar charts, and actionable fixes." />
          <Step number={4} title="Apply anywhere" description="Paste another URL and watch your theme intelligently re-skin it live in the preview." />
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 py-16 border-t bg-primary text-primary-foreground">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-3xl font-bold">Ready to Varnish your next theme?</h2>
          <p className="mt-3 opacity-90">No signup. No install. Just paste a URL and go.</p>
          <div className="mt-8">
            <Link
              to="/studio"
              className="inline-block px-8 py-3 rounded-lg bg-background text-foreground font-semibold hover:bg-background/90 transition-colors"
            >
              Open Studio →
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-6 py-6 border-t text-center text-sm text-muted-foreground">
        Varnish — Built for design hackers.
      </footer>
    </div>
  );
}

function FeatureCard({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-xl border bg-card p-6 shadow-sm hover:shadow-md transition-shadow">
      <h3 className="font-semibold text-lg mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
    </div>
  );
}

function Step({ number, title, description }: { number: number; title: string; description: string }) {
  return (
    <div className="flex gap-5 items-start">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-sm">
        {number}
      </div>
      <div>
        <h3 className="font-semibold text-lg">{title}</h3>
        <p className="text-sm text-muted-foreground leading-relaxed mt-1">{description}</p>
      </div>
    </div>
  );
}
