/**
 * The website document: what an owner builds in the website builder.
 *
 * A page is an ordered list of sections. Each section has a type (hero, story,
 * menu ...), a layout variant, a background tone and its own props - the text
 * and pictures an owner edits on the page itself. A theme (colours, fonts,
 * corners, motion) sits over all of it.
 *
 * Section-based on purpose. Free drag-and-drop is how a website builder ends
 * up with a text box hanging off the side of a phone screen; here an owner
 * moves whole sections and picks between layouts that were each designed to
 * hold up at every width, so nothing they do can make the page fall apart.
 *
 * Pure data and pure functions only: the builder (client), the renderer (both)
 * and the API (server) all import this module.
 */
import { imageUrlProblem, mapEmbedProblem, normalizeLink } from '@/lib/safe-url';
import { isTemplateId, type TemplateId } from './templates';

/* --------------------------------- theme ---------------------------------- */

export type Palette = {
  /** Page background. */
  bg: string;
  /** The alternate background some sections use, for rhythm down the page. */
  alt: string;
  /** Text. */
  ink: string;
  /** Secondary text. */
  muted: string;
  /** Buttons, links and the odd flourish. */
  accent: string;
};

export const FONT_PAIRS = {
  classic: { label: 'Classic', heading: "'Fraunces Variable', Georgia, serif", body: "'DM Sans Variable', system-ui, sans-serif", weight: 560, track: '-0.02em' },
  elegant: { label: 'Elegant', heading: "'Cormorant Garamond', Georgia, serif", body: "'DM Sans Variable', system-ui, sans-serif", weight: 500, track: '-0.01em' },
  modern: { label: 'Modern', heading: "'Bricolage Grotesque Variable', system-ui, sans-serif", body: "'DM Sans Variable', system-ui, sans-serif", weight: 700, track: '-0.035em' },
  bold: { label: 'Bold', heading: "'Anton', Impact, system-ui, sans-serif", body: "'DM Sans Variable', system-ui, sans-serif", weight: 400, track: '0.005em' },
  editorial: { label: 'Editorial', heading: "'Playfair Display Variable', Georgia, serif", body: "'Outfit Variable', system-ui, sans-serif", weight: 560, track: '-0.015em' },
  minimal: { label: 'Minimal', heading: "'Outfit Variable', system-ui, sans-serif", body: "'Outfit Variable', system-ui, sans-serif", weight: 500, track: '-0.04em' },
} as const;

export type FontPairId = keyof typeof FONT_PAIRS;

export type Theme = {
  palette: Palette;
  fonts: FontPairId;
  /** Corners on photos, cards and buttons. */
  radius: 'sharp' | 'soft' | 'round';
  buttons: 'solid' | 'outline';
  /** Headings in capitals, for the louder templates. */
  headings: 'normal' | 'upper';
  /** How much the page moves as it scrolls. */
  motion: 'off' | 'subtle' | 'lively';
};

/* -------------------------------- sections -------------------------------- */

export type Tone = 'base' | 'alt' | 'contrast' | 'accent';
export const TONES: { id: Tone; label: string }[] = [
  { id: 'base', label: 'Page' },
  { id: 'alt', label: 'Soft' },
  { id: 'contrast', label: 'Contrast' },
  { id: 'accent', label: 'Accent' },
];

export const ICONS = ['leaf', 'flame', 'star', 'clock', 'utensils', 'heart', 'wine', 'coffee', 'spark', 'fish', 'chef', 'pin'] as const;
export type IconId = (typeof ICONS)[number];

type Field =
  | { kind: 'text'; max: number }
  | { kind: 'longtext'; max: number }
  | { kind: 'image' }
  | { kind: 'link' }
  | { kind: 'map' }
  | { kind: 'icon' }
  | { kind: 'int'; min: number; max: number }
  | { kind: 'images'; max: number }
  | { kind: 'list'; max: number; item: Record<string, Field> };

const text = (max: number): Field => ({ kind: 'text', max });
const long = (max: number): Field => ({ kind: 'longtext', max });
const image: Field = { kind: 'image' };

const heading = { eyebrow: text(80), title: text(140), text: long(500) };

export type SectionSpec = {
  label: string;
  /** One line for the Add section dialog. */
  blurb: string;
  variants: { id: string; label: string }[];
  /** The tone a freshly added section gets. */
  tone: Tone;
  fields: Record<string, Field>;
  /** Shows live restaurant data rather than only typed text. */
  live?: boolean;
};

export const SECTIONS = {
  hero: {
    label: 'Opening',
    blurb: 'The first thing people see: a headline, a photo and the menu button.',
    variants: [
      { id: 'cover', label: 'Full photo' },
      { id: 'split', label: 'Side by side' },
      { id: 'centered', label: 'Centred collage' },
    ],
    tone: 'base',
    fields: { ...heading, image, image2: image, image3: image, button: text(40), button2: text(40), link2: { kind: 'link' } },
  },
  story: {
    label: 'Story',
    blurb: 'Who you are, in a paragraph or two, beside a photograph.',
    variants: [
      { id: 'split', label: 'Photo left' },
      { id: 'reverse', label: 'Photo right' },
      { id: 'overlap', label: 'Wide photo' },
    ],
    tone: 'base',
    fields: { eyebrow: text(80), title: text(140), body: long(3000), image, signature: text(80) },
  },
  features: {
    label: 'Highlights',
    blurb: 'Three or four things you are proud of.',
    variants: [
      { id: 'cards', label: 'Cards' },
      { id: 'numbered', label: 'Numbered' },
      { id: 'minimal', label: 'Icons' },
    ],
    tone: 'alt',
    fields: {
      ...heading,
      items: { kind: 'list', max: 6, item: { icon: { kind: 'icon' }, title: text(60), text: long(240) } },
    },
  },
  menu: {
    label: 'Menu',
    blurb: 'Dishes and prices, straight from your live menu.',
    variants: [
      { id: 'list', label: 'Price list' },
      { id: 'cards', label: 'Photo cards' },
      { id: 'feature', label: 'Featured dish' },
    ],
    tone: 'base',
    live: true,
    fields: { ...heading, button: text(40), categories: { kind: 'int', min: 1, max: 6 }, perCategory: { kind: 'int', min: 2, max: 12 } },
  },
  gallery: {
    label: 'Gallery',
    blurb: 'A wall of photographs of the food and the room.',
    variants: [
      { id: 'grid', label: 'Grid' },
      { id: 'mosaic', label: 'Mosaic' },
      { id: 'marquee', label: 'Moving strip' },
    ],
    tone: 'base',
    fields: { eyebrow: text(80), title: text(140), images: { kind: 'images', max: 12 } },
  },
  reviews: {
    label: 'Reviews',
    blurb: 'What your guests say about you.',
    variants: [
      { id: 'cards', label: 'Cards' },
      { id: 'spotlight', label: 'One big quote' },
    ],
    tone: 'alt',
    fields: {
      eyebrow: text(80),
      title: text(140),
      items: { kind: 'list', max: 6, item: { quote: long(360), name: text(60), detail: text(60) } },
    },
  },
  stats: {
    label: 'Numbers',
    blurb: 'A few figures worth bragging about.',
    variants: [
      { id: 'row', label: 'Row' },
      { id: 'band', label: 'Bold band' },
    ],
    tone: 'contrast',
    fields: { items: { kind: 'list', max: 4, item: { value: text(16), label: text(60) } } },
  },
  offers: {
    label: 'Offers',
    blurb: 'Your current public offers and coupon codes.',
    variants: [
      { id: 'cards', label: 'Cards' },
      { id: 'banner', label: 'Banner' },
    ],
    tone: 'accent',
    live: true,
    fields: { eyebrow: text(80), title: text(140) },
  },
  cta: {
    label: 'Call to action',
    blurb: 'A big invitation: book a table, order tonight.',
    variants: [
      { id: 'image', label: 'On a photo' },
      { id: 'band', label: 'Colour band' },
    ],
    tone: 'contrast',
    fields: { ...heading, button: text(40), link: { kind: 'link' }, image },
  },
  visit: {
    label: 'Visit us',
    blurb: 'Hours, address, phone and a map, from your profile.',
    variants: [
      { id: 'split', label: 'Details and map' },
      { id: 'cards', label: 'Three cards' },
    ],
    tone: 'base',
    live: true,
    fields: { ...heading, image, map: { kind: 'map' } },
  },
  ticker: {
    label: 'Ticker',
    blurb: 'A strip of words that scrolls across the page.',
    variants: [{ id: 'ticker', label: 'Ticker' }],
    tone: 'accent',
    fields: { items: { kind: 'list', max: 10, item: { text: text(40) } } },
  },
} satisfies Record<string, SectionSpec>;

export type SectionType = keyof typeof SECTIONS;
export const SECTION_TYPES = Object.keys(SECTIONS) as SectionType[];

export type Section = {
  id: string;
  type: SectionType;
  variant: string;
  tone: Tone;
  hidden?: boolean;
  props: Record<string, unknown>;
};

export type SiteDoc = {
  v: 1;
  /** The template it started from. Only the picker reads it. */
  template: TemplateId;
  theme: Theme;
  /** Empty means "use the restaurant's own". */
  brand: { name: string; logo: string };
  nav: { button: string };
  footer: { text: string };
  seo: { title: string; description: string };
  sections: Section[];
};

export const MAX_SECTIONS = 24;

/* ------------------------------- utilities -------------------------------- */

export const newId = () =>
  Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

/** Read `items.2.title` out of a section's props. */
export function getAt(value: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((at, key) =>
    at && typeof at === 'object' ? (at as Record<string, unknown>)[key] : undefined, value);
}

/** Immutable write of `items.2.title`. Arrays stay arrays. */
export function setAt<T>(value: T, path: string, next: unknown): T {
  const [head, ...rest] = path.split('.');
  const container = (value ?? (/^\d+$/.test(head) ? [] : {})) as Record<string, unknown> | unknown[];
  const child = rest.length ? setAt((container as Record<string, unknown>)[head], rest.join('.'), next) : next;
  if (Array.isArray(container)) {
    const copy = container.slice();
    copy[Number(head)] = child;
    return copy as T;
  }
  return { ...container, [head]: child } as T;
}

export const str = (v: unknown): string => (typeof v === 'string' ? v : '');
export const list = <T = Record<string, unknown>>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export function variantOf(section: Section): string {
  const spec = SECTIONS[section.type];
  return spec.variants.some((v) => v.id === section.variant) ? section.variant : spec.variants[0].id;
}

/* ------------------------------- sanitizing ------------------------------- */

const HEX = /^#[0-9a-f]{6}$/i;
// Control characters other than newline and tab have no business on a page.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

const cleanText = (v: unknown, max: number, multiline: boolean) => {
  let s = str(v).replace(CONTROL, '').replace(/\r\n?/g, '\n');
  if (!multiline) s = s.replace(/\s*\n\s*/g, ' ');
  s = s.replace(/\n{3,}/g, '\n\n').trim();
  return s.slice(0, max);
};

export type Problem = { path: string; message: string };

function cleanField(field: Field, value: unknown, path: string, problems: Problem[]): unknown {
  switch (field.kind) {
    case 'text':
      return cleanText(value, field.max, false);
    case 'longtext':
      return cleanText(value, field.max, true);
    case 'image': {
      const url = str(value).trim();
      const problem = imageUrlProblem(url);
      if (problem) problems.push({ path, message: problem });
      return problem ? '' : url;
    }
    case 'images':
      return list(value).map((v, i) => cleanField({ kind: 'image' }, v, `${path}.${i}`, problems))
        .filter(Boolean).slice(0, field.max);
    case 'link': {
      const raw = str(value).trim();
      if (!raw) return '';
      const result = normalizeLink(raw);
      if ('problem' in result) {
        problems.push({ path, message: result.problem });
        return '';
      }
      return result.url;
    }
    case 'map': {
      const url = str(value).trim();
      const problem = mapEmbedProblem(url);
      if (problem) problems.push({ path, message: problem });
      return problem ? '' : url;
    }
    case 'icon':
      return (ICONS as readonly string[]).includes(str(value)) ? value : 'star';
    case 'int': {
      const n = Math.round(Number(value));
      return Number.isFinite(n) ? Math.min(field.max, Math.max(field.min, n)) : field.min;
    }
    case 'list':
      return list(value).slice(0, field.max).map((item, i) =>
        Object.fromEntries(Object.entries(field.item).map(([key, f]) =>
          [key, cleanField(f, (item as Record<string, unknown>)?.[key], `${path}.${i}.${key}`, problems)])));
  }
}

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  (allowed as readonly unknown[]).includes(value) ? (value as T) : fallback;

/**
 * Bring anything the browser sent into the shape the renderer expects.
 *
 * Every string is length-limited and stripped of control characters, every
 * picture and link goes through the same checks as the rest of the dashboard
 * (so nothing reaches an `src` or `href` that the CSP would block or that is
 * not http/https), and unknown keys are dropped. Problems with pictures and
 * links are returned so the builder can say which one was refused.
 */
export function sanitizeDoc(input: unknown, fallbackTemplate: TemplateId): { doc: SiteDoc; problems: Problem[] } {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const problems: Problem[] = [];
  const theme = (raw.theme ?? {}) as Record<string, unknown>;
  const palette = (theme.palette ?? {}) as Record<string, unknown>;
  const color = (key: keyof Palette, fallback: string) => (HEX.test(str(palette[key])) ? str(palette[key]).toLowerCase() : fallback);
  const brand = (raw.brand ?? {}) as Record<string, unknown>;
  const nav = (raw.nav ?? {}) as Record<string, unknown>;
  const footer = (raw.footer ?? {}) as Record<string, unknown>;
  const seo = (raw.seo ?? {}) as Record<string, unknown>;

  const sections = list(raw.sections).slice(0, MAX_SECTIONS).flatMap((value, index): Section[] => {
    const s = value as Record<string, unknown>;
    const type = str(s.type) as SectionType;
    if (!(type in SECTIONS)) return [];
    const spec: SectionSpec = SECTIONS[type];
    const props = (s.props ?? {}) as Record<string, unknown>;
    return [{
      id: /^[a-z0-9]{4,24}$/.test(str(s.id)) ? str(s.id) : newId(),
      type,
      variant: pick(s.variant, spec.variants.map((v) => v.id), spec.variants[0].id),
      tone: pick(s.tone, ['base', 'alt', 'contrast', 'accent'] as const, spec.tone),
      ...(s.hidden === true ? { hidden: true } : {}),
      props: Object.fromEntries(Object.entries(spec.fields).map(([key, field]) =>
        [key, cleanField(field, props[key], `sections.${index}.props.${key}`, problems)])),
    }];
  });

  // Two sections sharing an id would make the builder edit both at once.
  const seen = new Set<string>();
  for (const s of sections) {
    while (seen.has(s.id)) s.id = newId();
    seen.add(s.id);
  }

  const logo = str(brand.logo).trim();
  const logoProblem = imageUrlProblem(logo);
  if (logoProblem) problems.push({ path: 'brand.logo', message: logoProblem });

  return {
    problems,
    doc: {
      v: 1,
      template: isTemplateId(raw.template) ? raw.template : fallbackTemplate,
      theme: {
        palette: {
          bg: color('bg', '#ffffff'),
          alt: color('alt', '#f4f4f2'),
          ink: color('ink', '#1b1b1b'),
          muted: color('muted', '#6b6b6b'),
          accent: color('accent', '#c2410c'),
        },
        fonts: pick(theme.fonts, Object.keys(FONT_PAIRS) as FontPairId[], 'classic'),
        radius: pick(theme.radius, ['sharp', 'soft', 'round'] as const, 'soft'),
        buttons: pick(theme.buttons, ['solid', 'outline'] as const, 'solid'),
        headings: pick(theme.headings, ['normal', 'upper'] as const, 'normal'),
        motion: pick(theme.motion, ['off', 'subtle', 'lively'] as const, 'subtle'),
      },
      brand: { name: cleanText(brand.name, 100, false), logo: logoProblem ? '' : logo },
      nav: { button: cleanText(nav.button, 30, false) },
      footer: { text: cleanText(footer.text, 300, true) },
      seo: { title: cleanText(seo.title, 70, false), description: cleanText(seo.description, 160, false) },
      sections,
    },
  };
}

/* --------------------------------- colour --------------------------------- */

const toRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Black or white, whichever reads better on this colour. */
export function onColor(hex: string): string {
  if (!HEX.test(hex)) return '#ffffff';
  const l = luminance(hex);
  return (l + 0.05) / 0.05 >= 1.05 / (l + 0.05) ? '#111111' : '#ffffff';
}

export const isDark = (hex: string) => HEX.test(hex) && luminance(hex) < 0.2;

/**
 * `fg`, nudged towards black or white until it reads on `bg`. Owners pick any
 * accent they like; this is what stops a gold button label disappearing on a
 * cream section, without overriding their colour where it already works.
 */
export function readable(fg: string, bg: string, min = 3): string {
  if (!HEX.test(fg) || !HEX.test(bg)) return fg;
  const lb = luminance(bg);
  const target = lb > 0.35 ? 0 : 255;
  const base = toRgb(fg);
  for (let step = 0; step <= 20; step += 1) {
    const mix = step / 20;
    const hex = `#${base.map((c) => Math.round(c + (target - c) * mix).toString(16).padStart(2, '0')).join('')}`;
    const lf = luminance(hex);
    if ((Math.max(lf, lb) + 0.05) / (Math.min(lf, lb) + 0.05) >= min) return hex;
  }
  return target ? '#ffffff' : '#000000';
}
