/**
 * The messages between the dashboard's Appearance screen and the guest app
 * framed in its phone preview, so the phone shows unsaved choices.
 *
 * The two may be on different origins (admin-x.example.com framing
 * menu-x.example.com), so they talk with postMessage rather than by reaching
 * into each other's DOM. What crosses is cosmetic only - a theme name, a
 * colour and two image addresses - and it is checked on arrival, because a
 * message is just data anyone could have sent. It changes nothing but the
 * look of that one framed page, and only until it reloads.
 */
import type { ThemeName } from '@/db/schema';
import { THEMES } from '@/lib/theme';

/** The guest page is listening; sent to the parent when it mounts. */
export const PREVIEW_READY = 'regulr:appearance-preview:ready';
/** The dashboard's current, possibly unsaved, choices. */
export const PREVIEW_APPLY = 'regulr:appearance-preview:apply';
/** Sent back once applied, with the page's new background colour. */
export const PREVIEW_APPLIED = 'regulr:appearance-preview:applied';

export type AppearancePreview = {
  theme: ThemeName;
  /** A hex colour, or null for the theme's own accent. */
  accentColor: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
};

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** A web address an <img> may load, or null. */
function imageUrl(v: unknown): string | null {
  if (typeof v !== 'string' || !v) return null;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

/** The preview a message carries, or null when it is not a well-formed one. */
export function readPreview(data: unknown): AppearancePreview | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (d.type !== PREVIEW_APPLY) return null;
  const theme = THEMES.find((t) => t.id === d.theme)?.id;
  if (!theme) return null;
  return {
    theme,
    accentColor: typeof d.accentColor === 'string' && HEX.test(d.accentColor) ? d.accentColor : null,
    logoUrl: imageUrl(d.logoUrl),
    coverUrl: imageUrl(d.coverUrl),
  };
}

/** True for an accent the form can send: a full hex colour, or none at all. */
export const isSendableAccent = (accent: string) => accent === '' || HEX.test(accent.trim());
