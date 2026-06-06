// Curated reference brands for similarity matching.
export type SeedBrand = {
  name: string;
  url: string;
  primary: string;
  bg: string;
  font: string;
  tags: string[];
};

export const SEED_BRANDS: SeedBrand[] = [
  { name: "Stripe", url: "https://stripe.com", primary: "#635BFF", bg: "#FFFFFF", font: "Inter", tags: ["fintech", "minimal"] },
  { name: "Linear", url: "https://linear.app", primary: "#5E6AD2", bg: "#08090A", font: "Inter Tight", tags: ["dark", "tech"] },
  { name: "Vercel", url: "https://vercel.com", primary: "#000000", bg: "#FFFFFF", font: "Geist", tags: ["minimal", "mono"] },
  { name: "Figma", url: "https://figma.com", primary: "#F24E1E", bg: "#FFFFFF", font: "Inter", tags: ["design", "playful"] },
  { name: "Notion", url: "https://notion.so", primary: "#000000", bg: "#FFFFFF", font: "Inter", tags: ["editorial", "clean"] },
  { name: "GitHub", url: "https://github.com", primary: "#0969DA", bg: "#FFFFFF", font: "Inter", tags: ["dev", "neutral"] },
  { name: "Spotify", url: "https://spotify.com", primary: "#1DB954", bg: "#000000", font: "Circular", tags: ["bold", "media"] },
  { name: "Discord", url: "https://discord.com", primary: "#5865F2", bg: "#23272A", font: "Ginto", tags: ["playful", "dark"] },
  { name: "Airbnb", url: "https://airbnb.com", primary: "#FF385C", bg: "#FFFFFF", font: "Cereal", tags: ["warm", "lifestyle"] },
  { name: "Slack", url: "https://slack.com", primary: "#611F69", bg: "#FFFFFF", font: "Lato", tags: ["productivity"] },
  { name: "OpenAI", url: "https://openai.com", primary: "#000000", bg: "#FFFFFF", font: "Söhne", tags: ["minimal", "editorial"] },
  { name: "Anthropic", url: "https://anthropic.com", primary: "#D97757", bg: "#F5F4EE", font: "Styrene", tags: ["warm", "editorial"] },
  { name: "Apple", url: "https://apple.com", primary: "#0071E3", bg: "#FFFFFF", font: "SF Pro", tags: ["minimal", "premium"] },
  { name: "Tailwind", url: "https://tailwindcss.com", primary: "#06B6D4", bg: "#0B1120", font: "Inter", tags: ["tech", "dark"] },
  { name: "Supabase", url: "https://supabase.com", primary: "#3ECF8E", bg: "#1C1C1C", font: "Custom", tags: ["dev", "dark"] },
  { name: "Framer", url: "https://framer.com", primary: "#0099FF", bg: "#FFFFFF", font: "Inter", tags: ["design", "vibrant"] },
  { name: "Webflow", url: "https://webflow.com", primary: "#4353FF", bg: "#FFFFFF", font: "Inter", tags: ["design", "tech"] },
  { name: "Shopify", url: "https://shopify.com", primary: "#008060", bg: "#FFFFFF", font: "Inter", tags: ["commerce"] },
  { name: "Coinbase", url: "https://coinbase.com", primary: "#0052FF", bg: "#FFFFFF", font: "Inter", tags: ["fintech"] },
  { name: "Twitch", url: "https://twitch.tv", primary: "#9146FF", bg: "#0E0E10", font: "Inter", tags: ["media", "dark"] },
  { name: "Robinhood", url: "https://robinhood.com", primary: "#00C805", bg: "#FFFFFF", font: "Capsule", tags: ["fintech", "bold"] },
  { name: "Duolingo", url: "https://duolingo.com", primary: "#58CC02", bg: "#FFFFFF", font: "Feather", tags: ["playful", "education"] },
  { name: "Cloudflare", url: "https://cloudflare.com", primary: "#F38020", bg: "#FFFFFF", font: "Inter", tags: ["tech"] },
  { name: "Mailchimp", url: "https://mailchimp.com", primary: "#FFE01B", bg: "#000000", font: "Cooper", tags: ["bold", "playful"] },
  { name: "Dropbox", url: "https://dropbox.com", primary: "#0061FF", bg: "#FFFFFF", font: "Sharp Grotesk", tags: ["clean"] },
  { name: "Zoom", url: "https://zoom.us", primary: "#2D8CFF", bg: "#FFFFFF", font: "Inter", tags: ["productivity"] },
  { name: "Asana", url: "https://asana.com", primary: "#F06A6A", bg: "#FFFFFF", font: "Inter", tags: ["productivity", "warm"] },
  { name: "Trello", url: "https://trello.com", primary: "#0079BF", bg: "#FFFFFF", font: "Inter", tags: ["productivity"] },
  { name: "Pinterest", url: "https://pinterest.com", primary: "#E60023", bg: "#FFFFFF", font: "Inter", tags: ["media", "warm"] },
  { name: "Reddit", url: "https://reddit.com", primary: "#FF4500", bg: "#FFFFFF", font: "Inter", tags: ["community"] },
  { name: "Medium", url: "https://medium.com", primary: "#000000", bg: "#FFFFFF", font: "Charter", tags: ["editorial", "minimal"] },
  { name: "Substack", url: "https://substack.com", primary: "#FF6719", bg: "#FFFFFF", font: "Spectral", tags: ["editorial", "warm"] },
  { name: "Arc Browser", url: "https://arc.net", primary: "#FFB199", bg: "#FFFFFF", font: "Inter", tags: ["playful", "warm"] },
  { name: "Raycast", url: "https://raycast.com", primary: "#FF6363", bg: "#0F0F0F", font: "Inter", tags: ["dark", "tech"] },
  { name: "Replit", url: "https://replit.com", primary: "#F26207", bg: "#0E1525", font: "Inter", tags: ["dev", "dark"] },
];

// Convert hex to OKLCH-ish lab for perceptual distance (simplified).
function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const v = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(v, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function srgbToLinear(c: number) {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function rgbToLab(rgb: [number, number, number]): [number, number, number] {
  const [r, g, b] = rgb.map(srgbToLinear);
  // sRGB -> XYZ (D65)
  const x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047;
  const y = r * 0.2126729 + g * 0.7151522 + b * 0.072175;
  const z = (r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const [fx, fy, fz] = [f(x), f(y), f(z)];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function deltaE(a: string, b: string): number {
  try {
    const la = rgbToLab(hexToRgb(a));
    const lb = rgbToLab(hexToRgb(b));
    return Math.sqrt(
      Math.pow(la[0] - lb[0], 2) + Math.pow(la[1] - lb[1], 2) + Math.pow(la[2] - lb[2], 2),
    );
  } catch {
    return 999;
  }
}

export function findTwins(primary: string, bg: string, limit = 5) {
  return SEED_BRANDS.map((b) => {
    const dp = deltaE(primary, b.primary);
    const db = deltaE(bg, b.bg);
    return { ...b, score: dp * 0.75 + db * 0.25, dp, db };
  })
    .sort((a, b) => a.score - b.score)
    .slice(0, limit);
}