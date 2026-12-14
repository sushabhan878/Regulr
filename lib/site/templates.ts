/**
 * The website templates an owner can start from.
 *
 * Pure data with no imports, so the dashboard's picker, the builder and the
 * renderer read the same list. A template is a starting point - a theme and a
 * set of sections with sample words and photographs (lib/site/presets.ts) -
 * and once picked, everything in it can be changed in the builder.
 *
 * There used to be ten fixed page layouts. Sites saved with one of those ids
 * are opened in the nearest of these six (see LEGACY below), so nobody's
 * website disappears.
 */

export type TemplateId = 'maison' | 'saffron' | 'daybreak' | 'blaze' | 'coast' | 'terra';

export type TemplateMeta = {
  id: TemplateId;
  name: string;
  /** One line, in plain words, about how it looks. */
  blurb: string;
  /** The kind of restaurant it was drawn for. */
  bestFor: string;
  tone: 'light' | 'dark';
  /** Background, ink, accent: for chips and placeholders. */
  swatch: { bg: string; ink: string; accent: string };
};

export const TEMPLATES: TemplateMeta[] = [
  {
    id: 'maison',
    name: 'Maison',
    blurb: 'Candlelit and quiet: near-black, champagne gold and a fine serif.',
    bestFor: 'Fine dining, tasting menus, cocktail bars',
    tone: 'dark',
    swatch: { bg: '#100f0d', ink: '#f2ece3', accent: '#c9a96e' },
  },
  {
    id: 'saffron',
    name: 'Saffron',
    blurb: 'Warm cream and terracotta, generous photos and a friendly serif.',
    bestFor: 'Indian, biryani, curry houses, thalis',
    tone: 'light',
    swatch: { bg: '#fbf5ec', ink: '#3a1d14', accent: '#b5461d' },
  },
  {
    id: 'daybreak',
    name: 'Daybreak',
    blurb: 'Soft and sunny, rounded corners and a playful collage.',
    bestFor: 'Cafés, bakeries, brunch, desserts',
    tone: 'light',
    swatch: { bg: '#fffaf5', ink: '#3b2a22', accent: '#e0694a' },
  },
  {
    id: 'blaze',
    name: 'Blaze',
    blurb: 'Loud and late-night: black, electric yellow and huge capitals.',
    bestFor: 'Burgers, street food, fried chicken, takeaways',
    tone: 'dark',
    swatch: { bg: '#0b0b0b', ink: '#fafafa', accent: '#ffd400' },
  },
  {
    id: 'coast',
    name: 'Coast',
    blurb: 'Airy whites and sea blue, with the view given room to breathe.',
    bestFor: 'Seafood, Mediterranean, beach and rooftop',
    tone: 'light',
    swatch: { bg: '#f7fafb', ink: '#0f2f3a', accent: '#1d7a99' },
  },
  {
    id: 'terra',
    name: 'Terra',
    blurb: 'Calm and modern: sand, olive and clean type, nothing extra.',
    bestFor: 'Farm to table, healthy, wine bars, bistros',
    tone: 'light',
    swatch: { bg: '#f4f1ea', ink: '#272a20', accent: '#7c5a3a' },
  },
];

export const DEFAULT_TEMPLATE: TemplateId = 'saffron';

/** Ids from the old fixed-layout templates, mapped to their nearest successor. */
export const LEGACY: Record<string, TemplateId> = {
  ember: 'maison',
  noir: 'maison',
  lumen: 'maison',
  cocoa: 'daybreak',
  neon: 'blaze',
  azure: 'coast',
  basil: 'terra',
  hanami: 'terra',
};

const BY_ID = new Map(TEMPLATES.map((t) => [t.id, t]));

export const isTemplateId = (value: unknown): value is TemplateId =>
  typeof value === 'string' && BY_ID.has(value as TemplateId);

/** The id for a stored value, old ids included. Never fails. */
export const templateId = (value: unknown): TemplateId =>
  isTemplateId(value) ? value : (typeof value === 'string' && LEGACY[value]) || DEFAULT_TEMPLATE;

export const templateMeta = (value: unknown): TemplateMeta => BY_ID.get(templateId(value))!;
