/**
 * One whole restaurant website: theme, top bar, sections and footer.
 *
 * The same component is the public page (server-rendered, `editing` false),
 * the builder's canvas (inside an EditContext, `editing` true) and the
 * template gallery's thumbnails (`still`: no motion, no scripts).
 */
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/outfit';
import '@fontsource-variable/playfair-display';
import '@fontsource/anton/latin-400.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import './site.css';
import { FONT_PAIRS, isDark, onColor, readable, variantOf, type Section, type SiteDoc } from '@/lib/site/doc';
import type { SiteData } from '@/lib/site/view';
import { BrandMark } from '@/components/ui/brand-mark';
import { Frame, Txt } from './edit';
import { SiteMotion } from './motion';
import { SiteIcon, StructuredData, sized } from './parts';
import { SECTION_VIEWS } from './sections';

const ANCHOR: Partial<Record<Section['type'], string>> = {
  story: 'about',
  menu: 'menu',
  gallery: 'gallery',
  reviews: 'reviews',
  visit: 'visit',
  offers: 'offers',
  features: 'highlights',
  cta: 'book',
};

const NAV_LABEL: Partial<Record<Section['type'], string>> = {
  story: 'About',
  menu: 'Menu',
  gallery: 'Gallery',
  reviews: 'Reviews',
  visit: 'Visit',
};

export function themeStyle(doc: SiteDoc): React.CSSProperties {
  const { palette: p, fonts } = doc.theme;
  const font = FONT_PAIRS[fonts];
  const onBg = readable(p.accent, p.bg);
  const onAlt = readable(p.accent, p.alt);
  const onInk = readable(p.accent, p.ink);
  return {
    '--bg': p.bg,
    '--alt': p.alt,
    '--ink': p.ink,
    '--muted': readable(p.muted, p.bg, 3.2),
    '--accent': p.accent,
    '--on-accent': onColor(p.accent),
    '--acc-bg': onBg,
    '--on-acc-bg': onColor(onBg),
    '--acc-alt': onAlt,
    '--on-acc-alt': onColor(onAlt),
    '--acc-ink': onInk,
    '--on-acc-ink': onColor(onInk),
    '--fh': font.heading,
    '--fb': font.body,
    '--fh-w': font.weight,
    '--fh-track': font.track,
  } as React.CSSProperties;
}

export function SitePage({ doc, data, editing = false, still = false }: {
  doc: SiteDoc;
  data: SiteData;
  editing?: boolean;
  /** For thumbnails: nothing moves and no script runs. */
  still?: boolean;
}) {
  const sections = doc.sections.filter((s) => editing || !s.hidden);
  const visible = sections.filter((s) => !s.hidden);
  const used = new Map<string, number>();
  const anchors = sections.map((s) => {
    const base = ANCHOR[s.type] ?? s.type;
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  });
  const links = visible.flatMap((s) => (NAV_LABEL[s.type] ? [{ href: `#${ANCHOR[s.type]}`, label: NAV_LABEL[s.type]! }] : []))
    .filter((l, i, all) => all.findIndex((x) => x.href === l.href) === i)
    .slice(0, 5);
  const first = visible[0];
  const overPhoto = first?.type === 'hero' && variantOf(first) === 'cover';
  const name = doc.brand.name || data.name;
  const logo = doc.brand.logo || data.logoUrl;

  return (
    <div
      className="rs"
      style={themeStyle(doc)}
      data-motion={still ? 'off' : doc.theme.motion}
      data-radius={doc.theme.radius}
      data-buttons={doc.theme.buttons}
      data-headings={doc.theme.headings}
      data-font={doc.theme.fonts}
      data-dark={isDark(doc.theme.palette.bg) ? '' : undefined}
      data-nav-over={overPhoto ? '' : undefined}
      data-editing={editing ? '' : undefined}
    >
      {!editing && !still && <StructuredData doc={doc} data={data} />}

      <header className="rs-nav">
        <div className="rs-nav-in">
          <a href="#top" className="rs-brand">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={sized(logo, 160)} alt="" width={40} height={40} />
            ) : (
              // Until the restaurant uploads a logo of its own.
              <BrandMark size={40} glow={false} />
            )}
            <Txt sid="$doc" path="brand.name" value={name} placeholder="Restaurant name" />
          </a>
          <nav aria-label="Main" className="rs-links">
            {links.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
          </nav>
          <a href={data.menuUrl} className="rs-nav-cta">
            <Txt sid="$doc" path="nav.button" value={doc.nav.button || 'Order now'} placeholder="Button" />
          </a>
          <button type="button" className="rs-burger" data-rs-toggle="" aria-label="Menu" aria-expanded="false">
            <SiteIcon name="menu" size={24} className="rs-burger-open" />
            <SiteIcon name="close" size={24} className="rs-burger-close" />
          </button>
        </div>
        <div className="rs-drawer">
          {links.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
          <a href={data.menuUrl} className="rs-btn">{doc.nav.button || 'Order now'}</a>
        </div>
      </header>

      <main id="top">
        {sections.map((s, i) => {
          const View = SECTION_VIEWS[s.type];
          return (
            <Frame key={s.id} section={s} index={i}>
              <span id={anchors[i]} className="rs-anchor" />
              <View s={s} data={data} doc={doc} anchor={anchors[i]} editing={editing} />
            </Frame>
          );
        })}
      </main>

      <footer className="rs-footer">
        <div className="rs-wrap rs-footer-grid">
          <div>
            <p className="rs-footer-name">{name}</p>
            <Txt sid="$doc" path="footer.text" value={doc.footer.text} as="p" className="rs-muted" multiline placeholder="A line about the restaurant" />
            {data.socials.length > 0 && (
              <ul className="rs-socials">
                {data.socials.map((s) => <li key={s.key}><a href={s.url} target="_blank" rel="noreferrer">{s.label}</a></li>)}
              </ul>
            )}
          </div>
          {data.hoursSummary.length > 0 && (
            <div>
              <h2 className="rs-label">Hours</h2>
              <ul className="rs-footer-list">
                {data.hoursSummary.map((h) => <li key={h.days}><span>{h.days}</span> <span>{h.value}</span></li>)}
              </ul>
            </div>
          )}
          <div>
            <h2 className="rs-label">Contact</h2>
            <ul className="rs-footer-list">
              {data.address && <li>{data.address}</li>}
              {data.phone && <li>{data.phoneHref ? <a href={data.phoneHref}>{data.phone}</a> : data.phone}</li>}
              {data.email && <li><a href={`mailto:${data.email}`}>{data.email}</a></li>}
              <li><a href={data.menuUrl} className="rs-link">Order online →</a></li>
            </ul>
          </div>
        </div>
        <div className="rs-wrap rs-footer-base">
          <span>© {data.year} {name}</span>
          <a href="#top">Back to top ↑</a>
        </div>
      </footer>

      {!still && <SiteMotion editing={editing} />}
    </div>
  );
}
