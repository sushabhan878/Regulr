/**
 * The small shared pieces every website template needs.
 *
 * Deliberately thin. Anything that decides LAYOUT stays inside each template,
 * because shared layout is exactly how ten templates become one template with
 * ten colour schemes. What is shared here is only the stuff that would
 * otherwise be copied verbatim ten times and get it slightly wrong ten times:
 * an image element with sane loading, the accent variable, and the structured
 * data a restaurant page should carry.
 */
import type { SiteView } from '@/lib/site/view';
import { cdnImage, IMG } from '@/lib/images';
import { templateMeta } from '@/lib/site/templates';

// Re-exported so a template can size a picture without a second import.
export { IMG };

/* ------------------------------- typography ------------------------------- */

export const FONTS = {
  serif: "'Fraunces Variable',Georgia,serif",
  display: "'Cormorant Garamond',Georgia,serif",
  sans: "'DM Sans Variable','Segoe UI',system-ui,sans-serif",
  geometric: "'DM Sans Variable',Futura,'Segoe UI',system-ui,sans-serif",
  grotesque: "'Bricolage Grotesque Variable',Impact,'Segoe UI',system-ui,sans-serif",
  mono: "'SF Mono',ui-monospace,'Cascadia Mono','Courier New',monospace",
} as const;

/* --------------------------------- images --------------------------------- */

/**
 * A photograph.
 *
 * A plain `<img>`, not `next/image`: every image on a template comes from the
 * same Cloudinary upload the rest of the dashboard uses, so there is nothing
 * for the optimiser to discover, and `next/image` would throw on any host not
 * listed in next.config.ts - which is the first thing that happens the day
 * someone pastes a URL.
 *
 * `null` renders a tinted block rather than a broken frame, so a template with
 * no photographs yet still looks deliberate.
 */
export function Photo({
  src,
  alt,
  className = '',
  priority = false,
  width = IMG.hero,
}: {
  src: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
  /** How wide this will really be drawn; the default suits a hero. */
  width?: number;
}) {
  if (!src) {
    return (
      <div
        aria-hidden
        className={`website-photo-placeholder ${className}`}
      />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={cdnImage(src, width)}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      className={`object-cover ${className}`}
    />
  );
}

/* ------------------------------ accent colour ----------------------------- */

/**
 * `--s-accent` for a template root: the restaurant's own accent when they
 * chose one in Appearance, otherwise the template's.
 *
 * Only the accent is wired this way. Templates use ordinary Tailwind palette
 * classes for everything else, because a template whose every colour bent to
 * one setting would stop being a design.
 */
function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const toRgb = (hex: string) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));

function contrast(a: number, b: number): number {
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function accentVars(view: SiteView, fallback: string): React.CSSProperties {
  const meta = templateMeta(view.template);
  const background = luminance(toRgb(meta.swatch.bg));
  const requested = toRgb(view.accent ?? fallback);
  const target = meta.tone === 'dark' ? 255 : 0;
  let color = requested;
  for (let mix = 0; mix <= 1 && contrast(luminance(color), background) < 4.5; mix += 0.05) {
    color = requested.map((channel) => Math.round(channel + (target - channel) * mix));
  }
  const ink = contrast(luminance(color), 0) >= contrast(luminance(color), 1) ? '#000' : '#fff';
  return {
    '--s-accent': `rgb(${color.join(' ')})`,
    '--s-on-accent': ink,
  } as React.CSSProperties;
}

/* ----------------------------- structured data ---------------------------- */

/**
 * schema.org Restaurant, as JSON-LD.
 *
 * This is the part that decides how the page looks in a Google result and
 * whether the opening hours and phone number show up there - which, for a
 * restaurant, is most of what a website is for. Built from the same view the
 * page renders, so it cannot drift out of step with it.
 */
export function StructuredData({ view }: { view: SiteView }) {
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: view.name,
    description: view.subline,
    ...(view.siteUrl ? { url: view.siteUrl } : {}),
    hasMenu: view.menuUrl,
    ...(view.logoUrl ? { logo: view.logoUrl } : {}),
    ...(view.heroImage ? { image: view.heroImage } : {}),
    ...(view.phone ? { telephone: view.phone } : {}),
    ...(view.email ? { email: view.email } : {}),
    ...(view.address
      ? { address: { '@type': 'PostalAddress', streetAddress: view.address } }
      : {}),
    ...(view.hours.some((h) => !h.closed)
      ? {
          openingHoursSpecification: view.hours
            .filter((h) => !h.closed)
            .map((h) => ({
              '@type': 'OpeningHoursSpecification',
              dayOfWeek: `https://schema.org/${h.label}`,
              opens: h.open,
              closes: h.close,
            })),
        }
      : {}),
    ...(view.socials.length ? { sameAs: view.socials.map((s) => s.url) } : {}),
  };

  return (
    <script
      type="application/ld+json"
      /*
       * Every `<` leaves as a \u003c escape.
       *
       * JSON.stringify does not escape `<`, and the HTML parser does not look
       * for JSON inside this element - it looks for the characters `</script`.
       * So a restaurant named `X</script><script>...` closed this tag and ran
       * whatever followed, on the restaurant's own public website, from a field
       * typed into the dashboard.
       *
       * This line used to read `.replace(/</g, '\u003c')`, which looks like
       * the fix and is not: in a JavaScript string literal '\u003c' already IS
       * the character `<`, so it replaced every `<` with itself. The escape has
       * to survive into the JSON text, which needs the backslash escaped in the
       * literal. JSON.parse turns it back into `<`, so consumers see the name
       * unchanged.
       */
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, '\\u003c'),
      }}
    />
  );
}

/* --------------------------------- shared --------------------------------- */

/*
 * Keys are positions, not text.
 *
 * These three lists are keyed by owner-typed strings, none of which the app
 * makes unique: two categories can both be called "Specials", two offers can
 * share a title, and a highlight's title may be left blank - and `.default('')`
 * means two blank ones collide on the empty string. React needs the key to
 * tell siblings apart, so duplicates make it reuse the wrong node. The lists
 * are rendered once on the server from a fixed view and never reordered or
 * filtered in the browser, so the index is both stable and unique here.
 */

/** The links a template puts in its nav, filtered to sections that exist. */
export function navLinks(view: SiteView): { href: string; label: string }[] {
  return [
    view.has.about && { href: '#story', label: 'Story' },
    view.has.menu && { href: '#menu', label: 'Menu' },
    view.has.gallery && { href: '#gallery', label: 'Gallery' },
    view.has.visit && { href: '#visit', label: 'Visit' },
  ].filter((v): v is { href: string; label: string } => Boolean(v));
}

export type TemplateProps = { view: SiteView };
