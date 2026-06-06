export type ThemeTokens = {
  colorScheme: "light" | "dark";
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    surface: string;
    border: string;
    textPrimary: string;
    textSecondary: string;
    success: string;
    warning: string;
    danger: string;
  };
  fonts: {
    heading: string;
    body: string;
    mono: string;
  };
  fontSizes: {
    h1: number;
    h2: number;
    h3: number;
    body: number;
    small: number;
  };
  fontWeights: {
    regular: number;
    medium: number;
    bold: number;
  };
  radius: number; // px
  baseUnit: number; // px
  buttons: {
    primary: { bg: string; text: string; radius: number };
    secondary: { bg: string; text: string; radius: number };
  };
  images: { logo?: string; favicon?: string; ogImage?: string };
  effects: {
    shadow: number; // 0-5 intensity
    lineHeight: number; // 1.0 - 2.0
    letterSpacing: number; // em * 1000 (so -50 => -0.05em)
    link: string;
    gradientAngle: number; // deg
  };
};

export const DEFAULT_TOKENS: ThemeTokens = {
  colorScheme: "light",
  colors: {
    primary: "#3b82f6",
    secondary: "#64748b",
    accent: "#f59e0b",
    background: "#ffffff",
    surface: "#f8fafc",
    border: "#e2e8f0",
    textPrimary: "#0f172a",
    textSecondary: "#475569",
    success: "#10b981",
    warning: "#f59e0b",
    danger: "#ef4444",
  },
  fonts: {
    heading: "Inter",
    body: "Inter",
    mono: "JetBrains Mono",
  },
  fontSizes: { h1: 48, h2: 32, h3: 22, body: 16, small: 13 },
  fontWeights: { regular: 400, medium: 500, bold: 700 },
  radius: 8,
  baseUnit: 8,
  buttons: {
    primary: { bg: "#3b82f6", text: "#ffffff", radius: 8 },
    secondary: { bg: "transparent", text: "#3b82f6", radius: 8 },
  },
  images: {},
  effects: {
    shadow: 2,
    lineHeight: 1.55,
    letterSpacing: -10,
    link: "#3b82f6",
    gradientAngle: 135,
  },
};

const px = (v: any, d: number): number => {
  if (typeof v === "number") return v;
  if (typeof v === "string") return parseInt(v, 10) || d;
  return d;
};

export function fromBranding(branding: any): ThemeTokens {
  const c = branding?.colors ?? {};
  const t = branding?.typography ?? {};
  const fs = t.fontSizes ?? {};
  const fw = t.fontWeights ?? {};
  const families = t.fontFamilies ?? {};
  const fonts = Array.isArray(branding?.fonts) ? branding.fonts : [];
  const radius = px(branding?.spacing?.borderRadius, 8);
  const baseUnit = px(branding?.spacing?.baseUnit, 8);
  const heading = families.heading ?? families.primary ?? fonts[0]?.family ?? "Inter";
  const body = families.primary ?? families.body ?? fonts[0]?.family ?? "Inter";
  const mono = families.code ?? families.mono ?? fonts.find((f: any) => /mono/i.test(f?.family ?? ""))?.family ?? "JetBrains Mono";
  const btn = branding?.components ?? {};
  const bp = btn.buttonPrimary ?? {};
  const bs = btn.buttonSecondary ?? {};
  const imgs = branding?.images ?? {};
  return {
    colorScheme: branding?.colorScheme === "dark" ? "dark" : "light",
    colors: {
      primary: c.primary ?? DEFAULT_TOKENS.colors.primary,
      secondary: c.secondary ?? DEFAULT_TOKENS.colors.secondary,
      accent: c.accent ?? DEFAULT_TOKENS.colors.accent,
      background: c.background ?? DEFAULT_TOKENS.colors.background,
      surface: c.surface ?? c.backgroundSecondary ?? DEFAULT_TOKENS.colors.surface,
      border: c.border ?? DEFAULT_TOKENS.colors.border,
      textPrimary: c.textPrimary ?? DEFAULT_TOKENS.colors.textPrimary,
      textSecondary: c.textSecondary ?? DEFAULT_TOKENS.colors.textSecondary,
      success: c.success ?? DEFAULT_TOKENS.colors.success,
      warning: c.warning ?? DEFAULT_TOKENS.colors.warning,
      danger: c.danger ?? c.error ?? DEFAULT_TOKENS.colors.danger,
    },
    fonts: { heading, body, mono },
    fontSizes: {
      h1: px(fs.h1, 48),
      h2: px(fs.h2, 32),
      h3: px(fs.h3, 22),
      body: px(fs.body, 16),
      small: px(fs.small ?? fs.caption, 13),
    },
    fontWeights: {
      regular: Number(fw.regular ?? fw.normal) || 400,
      medium: Number(fw.medium) || 500,
      bold: Number(fw.bold) || 700,
    },
    radius,
    baseUnit,
    buttons: {
      primary: {
        bg: bp.background ?? c.primary ?? DEFAULT_TOKENS.buttons.primary.bg,
        text: bp.textColor ?? bp.color ?? "#ffffff",
        radius: px(bp.borderRadius, radius),
      },
      secondary: {
        bg: bs.background ?? "transparent",
        text: bs.textColor ?? bs.color ?? c.primary ?? DEFAULT_TOKENS.buttons.secondary.text,
        radius: px(bs.borderRadius, radius),
      },
    },
    images: {
      logo: branding?.logo ?? imgs.logo,
      favicon: imgs.favicon,
      ogImage: imgs.ogImage,
    },
    effects: {
      shadow: DEFAULT_TOKENS.effects.shadow,
      lineHeight: DEFAULT_TOKENS.effects.lineHeight,
      letterSpacing: DEFAULT_TOKENS.effects.letterSpacing,
      link: c.link ?? c.primary ?? DEFAULT_TOKENS.effects.link,
      gradientAngle: DEFAULT_TOKENS.effects.gradientAngle,
    },
  };
}

export function tokensToCss(t: ThemeTokens): string {
  return `:root{
  --primary:${t.colors.primary};
  --secondary:${t.colors.secondary};
  --accent:${t.colors.accent};
  --background:${t.colors.background};
  --surface:${t.colors.surface};
  --border:${t.colors.border};
  --text-primary:${t.colors.textPrimary};
  --text-secondary:${t.colors.textSecondary};
  --success:${t.colors.success};
  --warning:${t.colors.warning};
  --danger:${t.colors.danger};
  --font-heading:'${t.fonts.heading}',system-ui,sans-serif;
  --font-body:'${t.fonts.body}',system-ui,sans-serif;
  --font-mono:'${t.fonts.mono}',ui-monospace,monospace;
  --fs-h1:${t.fontSizes.h1}px;
  --fs-h2:${t.fontSizes.h2}px;
  --fs-h3:${t.fontSizes.h3}px;
  --fs-body:${t.fontSizes.body}px;
  --fs-small:${t.fontSizes.small}px;
  --fw-regular:${t.fontWeights.regular};
  --fw-medium:${t.fontWeights.medium};
  --fw-bold:${t.fontWeights.bold};
  --radius:${t.radius}px;
  --base-unit:${t.baseUnit}px;
  --btn-primary-bg:${t.buttons.primary.bg};
  --btn-primary-text:${t.buttons.primary.text};
  --btn-primary-radius:${t.buttons.primary.radius}px;
  --btn-secondary-bg:${t.buttons.secondary.bg};
  --btn-secondary-text:${t.buttons.secondary.text};
  --btn-secondary-radius:${t.buttons.secondary.radius}px;
  --shadow-sm:0 1px ${t.effects.shadow}px color-mix(in oklab, ${t.colors.textPrimary} ${t.effects.shadow * 3}%, transparent);
  --shadow-md:0 ${t.effects.shadow * 2}px ${t.effects.shadow * 6}px color-mix(in oklab, ${t.colors.textPrimary} ${t.effects.shadow * 5}%, transparent);
  --shadow-lg:0 ${t.effects.shadow * 4}px ${t.effects.shadow * 14}px color-mix(in oklab, ${t.colors.textPrimary} ${t.effects.shadow * 6}%, transparent);
  --line-height:${t.effects.lineHeight};
  --letter-spacing:${(t.effects.letterSpacing / 1000).toFixed(3)}em;
  --link:${t.effects.link};
  --gradient-angle:${t.effects.gradientAngle}deg;
  --gradient-hero:linear-gradient(var(--gradient-angle), var(--primary) 0%, var(--accent) 100%);
}`;
}

export const POPULAR_FONTS = [
  "Inter",
  "Roboto",
  "Poppins",
  "Manrope",
  "DM Sans",
  "Space Grotesk",
  "Plus Jakarta Sans",
  "Sora",
  "Outfit",
  "Geist",
  "IBM Plex Sans",
  "Work Sans",
  "Playfair Display",
  "Lora",
  "JetBrains Mono",
];