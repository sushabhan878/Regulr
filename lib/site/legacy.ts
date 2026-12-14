/**
 * Open a website saved by the old fixed-layout editor in the builder.
 *
 * Before the builder, a website was a template id plus one flat set of fields
 * (`website_content`). This maps that onto the nearest new template's
 * sections, keeping every word and picture the owner had set and hiding the
 * sections they had switched off. It runs on read, so nothing in the database
 * has to be rewritten for an old site to keep working.
 */
import type { SiteContent } from '@/db/schema';
import { sanitizeDoc, type Section, type SiteDoc } from './doc';
import { buildTemplateDoc, type Basics } from './presets';
import { templateId } from './templates';

const has = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

export function legacyToDoc(template: string | null, content: SiteContent | null, basics: Basics): SiteDoc {
  const id = templateId(template);
  const doc = buildTemplateDoc(id, basics);
  const c = content ?? {};

  const patch = (type: Section['type'], props: Record<string, unknown>, hide?: boolean) => {
    for (const s of doc.sections.filter((x) => x.type === type)) {
      for (const [key, value] of Object.entries(props)) if (value !== undefined) s.props[key] = value;
      if (hide) s.hidden = true;
    }
  };
  const ifSet = (v: unknown) => (has(v) ? v : undefined);

  patch('hero', {
    eyebrow: ifSet(c.eyebrow),
    title: ifSet(c.headline),
    text: ifSet(c.subline),
    image: ifSet(c.heroImageUrl),
    button: ifSet(c.ctaLabel),
    button2: has(c.bookingUrl) ? (ifSet(c.bookingLabel) ?? 'Reserve a table') : undefined,
    link2: ifSet(c.bookingUrl),
  });
  patch('story', { title: ifSet(c.aboutTitle), body: ifSet(c.aboutBody), image: ifSet(c.aboutImageUrl) }, c.showAbout === false);
  const highlights = (c.highlights ?? []).filter((h) => has(h?.title) || has(h?.body));
  patch('features', highlights.length ? {
    items: highlights.map((h, i) => ({ icon: ['star', 'heart', 'leaf', 'flame'][i % 4], title: h.title ?? '', text: h.body ?? '' })),
  } : {}, c.showHighlights === false);
  patch('menu', { title: ifSet(c.menuTitle) }, c.showMenu === false);
  const gallery = (c.gallery ?? []).filter(has);
  patch('gallery', { title: ifSet(c.galleryTitle), images: gallery.length ? gallery : undefined }, c.showGallery === false);
  patch('reviews', has(c.quote) ? { items: [{ quote: c.quote, name: c.quoteBy ?? '', detail: '' }] } : {}, c.showQuote === false);
  patch('offers', {}, c.showOffers === false);
  patch('visit', { title: ifSet(c.visitTitle), map: ifSet(c.mapEmbedUrl) }, c.showVisit === false);
  if (has(c.bookingUrl)) patch('cta', { link: c.bookingUrl });

  doc.brand = { name: c.name?.trim() ?? '', logo: c.logoUrl?.trim() ?? '' };
  if (/^#[0-9a-f]{6}$/i.test(c.accent ?? '')) doc.theme.palette.accent = c.accent!.toLowerCase();
  doc.seo = { title: c.seoTitle?.trim() ?? '', description: c.seoDescription?.trim() ?? '' };

  // This runs on every read, so ids must come out the same each time - the
  // builder compares revisions (hashes of the whole page) to spot changes.
  doc.sections = doc.sections.map((s, i) => ({ ...s, id: `legacy${i}${s.type}` }));
  return sanitizeDoc(doc, id).doc;
}
