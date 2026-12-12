import type { ThemeName } from '@/db/schema';

export const THEMES: {
  id: ThemeName;
  name: string;
  description: string;
  suits: string;
  /** Preview swatches for the admin picker: [bg, surface, accent, fg] */
  swatches: [string, string, string, string];
}[] = [
  {
    id: 'classic_warm',
    name: 'Classic Warm',
    description: 'Cream background, serif headings, rounded cards, earthy accents',
    suits: 'Cafés and family restaurants',
    swatches: ['#faf5ec', '#ffffff', '#b4531f', '#2b2318'],
  },
  {
    id: 'modern_dark',
    name: 'Modern Dark',
    description: 'Near-black background, neon accent, bold sans-serif, glow shadows',
    suits: 'Bars and fast food',
    swatches: ['#0b0b0f', '#15151c', '#2ee6a8', '#f5f5f7'],
  },
  {
    id: 'minimal_fresh',
    name: 'Minimal Fresh',
    description: 'White space, thin borders, one accent colour, compact list layout',
    suits: 'Fine dining and bakeries',
    swatches: ['#ffffff', '#ffffff', '#1d4ed8', '#111827'],
  },
];

export const themeMeta = (id: ThemeName) =>
  THEMES.find((t) => t.id === id) ?? THEMES[0];

/** "#b4531f" -> "180 83 31" (the format the CSS variables expect). */
export function hexToRgbChannels(hex: string): string | null {
  const m = /^#?([a-f\d]{3}|[a-f\d]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const int = parseInt(h, 16);
  return `${(int >> 16) & 255} ${(int >> 8) & 255} ${int & 255}`;
}

/** Pick black or white text for a given accent so contrast stays readable. */
export function readableOn(hex: string): string {
  const ch = hexToRgbChannels(hex);
  if (!ch) return '255 255 255';
  const [r, g, b] = ch.split(' ').map(Number);
  // Relative luminance, sRGB.
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return L > 0.45 ? '17 17 17' : '255 255 255';
}

/**
 * Inline style overrides for the accent colour the owner chose in Appearance.
 * Returned as a plain object so it can be spread onto a server-rendered div.
 */
export function accentOverride(hex: string | null): Record<string, string> {
  if (!hex) return {};
  const ch = hexToRgbChannels(hex);
  if (!ch) return {};
  return {
    '--c-accent': ch,
    '--c-accent-fg': readableOn(hex),
  };
}
