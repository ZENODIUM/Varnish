# Varnish

Reference implementation of a theme extraction and re-skinning studio. Varnish pulls design tokens from any website, lets you tweak them live, runs accessibility audits, and applies AI-generated CSS to preview pages.

## Features

- **Theme extraction** — Scrape a source URL with [Firecrawl](https://firecrawl.dev) and decode colors, typography, spacing, buttons, and more into editable tokens.
- **Live token editor** — Adjust colors, fonts, sizes, weights, radius, shadows, and button styles; changes stream into a preview iframe via CSS variables.
- **Accessibility audit** — WCAG contrast checks plus AI-generated critique and implementation notes.
- **AI re-skin** — Generate calibrated CSS that maps extracted tokens onto a target page's structure.
- **Brand twins** — Find well-known sites with similar color palettes for inspiration.

## Tech stack

- [TanStack Start](https://tanstack.com/start) + [TanStack Router](https://tanstack.com/router)
- React 19, TypeScript, Tailwind CSS 4
- [shadcn/ui](https://ui.shadcn.com) components
- [Firecrawl](https://firecrawl.dev) for scraping and branding extraction
- [Vercel AI SDK](https://sdk.vercel.ai/docs) for audit and re-skin generation

## Getting started

### Prerequisites

- [Bun](https://bun.sh) (recommended) or Node.js 20+

### Install

```bash
git clone https://github.com/ZENODIUM/Varnish.git
cd Varnish
bun install
```

### Environment variables

Copy the example env file and add your own keys:

```bash
cp .env.example .env
```

| Variable | Required for | Description |
|----------|--------------|-------------|
| `FIRECRAWL_API_KEY` | Extraction, scraping | [Firecrawl](https://firecrawl.dev) API key |
| `LOVABLE_API_KEY` | Audit, AI re-skin | AI gateway key for audit and re-skin features |

Never commit `.env` to git. Only `.env.example` (with empty placeholders) is tracked.

### Run locally

```bash
bun run dev
```

Open [http://localhost:3000](http://localhost:3000) for the landing page, or go straight to [http://localhost:3000/studio](http://localhost:3000/studio).

### Build

```bash
bun run build
bun run preview
```

## Scripts

| Command | Description |
|---------|-------------|
| `bun run dev` | Start the dev server |
| `bun run build` | Production build |
| `bun run preview` | Preview the production build |
| `bun run lint` | Run ESLint |
| `bun run format` | Format with Prettier |

## Project structure

```text
src/
├── routes/
│   ├── index.tsx          # Landing page
│   ├── studio.index.tsx   # Main studio UI
│   └── api/public/
│       └── demo-preview.ts  # Demo iframe HTML for live token preview
├── lib/
│   ├── firecrawl.functions.ts  # Theme extraction, scraping, AI re-skin
│   ├── audit.functions.ts      # WCAG checks + AI audit report
│   ├── theme-tokens.ts         # Token types, defaults, CSS serializer
│   └── brand-twins.ts          # Similar-brand lookup
└── components/ui/         # shadcn/ui primitives
```

## How it works

1. Paste a **source URL** (e.g. `https://stripe.com`) in Studio and click **Extract**.
2. Firecrawl returns branding data, normalized into a `ThemeTokens` object.
3. Edit tokens in the side panel; CSS variables are injected into the preview iframe.
4. Optionally run an **audit** or **re-skin** a target page using the current tokens.

## Notes

This repo is **reference code** — useful for studying patterns around token extraction, live theming, and AI-assisted CSS generation. It is not a production deployment template out of the box.

Some features depend on external APIs (`FIRECRAWL_API_KEY`, `LOVABLE_API_KEY`). Without them, extraction and AI features will fail gracefully with configuration errors.
