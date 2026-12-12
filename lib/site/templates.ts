/**
 * The website templates an owner can pick from.
 *
 * Pure data, no components and no server imports, so the dashboard's picker
 * and the site renderer read the same list. The components live in
 * components/site/registry.tsx, which maps an id from here to a React
 * component; keeping them apart is what lets this module be imported into a
 * client bundle without dragging ten page layouts along with it.
 *
 * Each template brings its OWN palette and typography rather than inheriting
 * the guest app's `data-theme` tokens. That is the whole point: ten templates
 * that all resolved to the same three themes would be ten layouts of the same
 * website. The restaurant's accent colour can still be woven through one, as
 * `accentUsage` records.
 */

export type TemplateId =
  | 'ember'
  | 'saffron'
  | 'noir'
  | 'basil'
  | 'hanami'
  | 'cocoa'
  | 'neon'
  | 'azure'
  | 'terra'
  | 'lumen';

export type TemplateMeta = {
  id: TemplateId;
  /** What the owner sees in the picker. */
  name: string;
  /** One line, in plain words, about how it looks. */
  blurb: string;
  /** The kind of restaurant it was drawn for. */
  bestFor: string;
  /** Light or dark, so the picker can group them. */
  tone: 'light' | 'dark';
  /**
   * How the page is built. Shown in the picker and drawn as its thumbnail,
   * because "photo-led" or "editorial" tells an owner more about whether a
   * template suits them than any adjective about colour does.
   */
  layout: 'photo' | 'split' | 'centered' | 'editorial';
  /**
   * Three colours for the picker's thumbnail: background, ink, accent.
   * These mirror the template's own palette - change one, change both.
   */
  swatch: { bg: string; ink: string; accent: string };
};

export const TEMPLATES: TemplateMeta[] = [
  {
    id: 'ember',
    name: 'Ember & Oak',
    blurb: 'Smoky charcoal and amber, a full-bleed photo and a heavy serif.',
    bestFor: 'Grill houses, steak, barbecue',
    tone: 'dark',
    layout: 'photo',
    swatch: { bg: '#1a1512', ink: '#f5ece2', accent: '#e07a3f' },
  },
  {
    id: 'saffron',
    name: 'Saffron Road',
    blurb: 'Warm cream and terracotta with marigold trim and ornament.',
    bestFor: 'Indian, curry houses, thalis',
    tone: 'light',
    layout: 'centered',
    swatch: { bg: '#fdf6ec', ink: '#3d2317', accent: '#c6522b' },
  },
  {
    id: 'noir',
    name: 'Noir',
    blurb: 'Near black, hairline rules and a lot of quiet space.',
    bestFor: 'Fine dining, tasting menus, cocktail bars',
    tone: 'dark',
    layout: 'centered',
    swatch: { bg: '#0c0c0d', ink: '#ece9e4', accent: '#bfa06a' },
  },
  {
    id: 'basil',
    name: 'Basil & Stone',
    blurb: 'Trattoria green on cream, with a hand-drawn feel.',
    bestFor: 'Pizzeria, pasta, Italian',
    tone: 'light',
    layout: 'split',
    swatch: { bg: '#fbf8f1', ink: '#1f3425', accent: '#2f6b40' },
  },
  {
    id: 'hanami',
    name: 'Hanami',
    blurb: 'Paper white, one vermilion mark, strict vertical rhythm.',
    bestFor: 'Sushi, ramen, izakaya',
    tone: 'light',
    layout: 'split',
    swatch: { bg: '#faf9f7', ink: '#1c1c1b', accent: '#c9372c' },
  },
  {
    id: 'cocoa',
    name: 'Cocoa & Crumb',
    blurb: 'Soft pastels, rounded cards and a friendly, open face.',
    bestFor: 'Cafés, bakeries, patisserie, brunch',
    tone: 'light',
    layout: 'split',
    swatch: { bg: '#fff9f4', ink: '#4a3328', accent: '#d98a6a' },
  },
  {
    id: 'neon',
    name: 'Neon Alley',
    blurb: 'Black with electric lime, chunky caps and sticker badges.',
    bestFor: 'Street food, burgers, late-night',
    tone: 'dark',
    layout: 'editorial',
    swatch: { bg: '#0a0a0a', ink: '#fafafa', accent: '#c6f24e' },
  },
  {
    id: 'azure',
    name: 'Azure Coast',
    blurb: 'Whitewashed and airy, sea blue, photographs given room.',
    bestFor: 'Seafood, Mediterranean, beachside',
    tone: 'light',
    layout: 'centered',
    swatch: { bg: '#f7fbfd', ink: '#13353f', accent: '#2a7fa8' },
  },
  {
    id: 'terra',
    name: 'Terra',
    blurb: 'Olive and sand, an editorial two-column, understated.',
    bestFor: 'Farm to table, vegetarian, wine bars',
    tone: 'light',
    layout: 'editorial',
    swatch: { bg: '#f6f4ee', ink: '#2e3326', accent: '#7a8450' },
  },
  {
    id: 'lumen',
    name: 'Lumen',
    blurb: 'An evening gradient with glass cards that catch the light.',
    bestFor: 'Rooftop bars, lounges, hotel dining',
    tone: 'dark',
    layout: 'photo',
    swatch: { bg: '#0d1021', ink: '#eef0ff', accent: '#8b6cf0' },
  },
];

export const DEFAULT_TEMPLATE: TemplateId = 'ember';

const BY_ID = new Map(TEMPLATES.map((t) => [t.id, t]));

export const isTemplateId = (value: unknown): value is TemplateId =>
  typeof value === 'string' && BY_ID.has(value as TemplateId);

/** The template meta for a stored value, falling back rather than failing. */
export const templateMeta = (value: unknown): TemplateMeta =>
  (isTemplateId(value) ? BY_ID.get(value) : BY_ID.get(DEFAULT_TEMPLATE))!;

/** The id to render for a stored value. Never null: a hosted site is never blank. */
export const templateId = (value: unknown): TemplateId =>
  isTemplateId(value) ? value : DEFAULT_TEMPLATE;
