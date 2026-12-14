/**
 * The website's sections. Every template is built from these.
 *
 * Each section has two or three layouts (variants), and each layout was drawn
 * to hold up from a phone to a wide screen - the CSS in site.css uses
 * container queries, so the builder's phone preview is the real phone layout.
 * Owner-typed words go through <Txt>, pictures through <Pic>, so the same code
 * is the live page and the editable page.
 *
 * Live data (menu, offers, hours, address) comes from `data` and is never
 * stored in the document, so it cannot go stale.
 */
import { list, str, variantOf, type Section, type SiteDoc } from '@/lib/site/doc';
import type { SiteData, SiteDish } from '@/lib/site/view';
import { AddItem, EditorNote, IconSwap, ItemTools, Pic, Txt } from './edit';
import { SiteIcon, sized } from './parts';

export type SectionProps = { s: Section; data: SiteData; doc: SiteDoc; anchor: string; editing: boolean };

type Item = Record<string, unknown>;
const d = (n: number) => ({ '--d': n }) as React.CSSProperties;
const int = (v: unknown, fallback: number) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : fallback);
const cls = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ');

function sectionClass(s: Section, ...extra: (string | false)[]) {
  return cls('rs-sec', `rs-${s.type}`, `rs-${s.type}--${variantOf(s)}`, `rs-tone-${s.tone}`, ...extra);
}

/** Eyebrow, heading and intro: the head of most sections. */
function Head({ s, center, editing, as = 'h2' }: { s: Section; center?: boolean; editing: boolean; as?: 'h1' | 'h2' }) {
  const p = s.props;
  const show = editing || str(p.eyebrow) || str(p.title) || str(p.text);
  if (!show) return null;
  return (
    <div className={cls('rs-head', center && 'rs-head--center')}>
      <div data-r=""><Txt sid={s.id} path="eyebrow" value={str(p.eyebrow)} className="rs-eyebrow" placeholder="Small heading" /></div>
      <div data-r="" style={d(1)}><Txt sid={s.id} path="title" value={str(p.title)} as={as} className={as === 'h1' ? 'rs-h1' : 'rs-h2'} placeholder="Heading" /></div>
      {'text' in p && (
        <div data-r="" style={d(2)}><Txt sid={s.id} path="text" value={str(p.text)} as="p" className="rs-lead" multiline placeholder="A sentence or two (optional)" /></div>
      )}
    </div>
  );
}

function MenuButton({ s, data, path = 'button', ghost }: { s: Section; data: SiteData; path?: string; ghost?: boolean }) {
  return (
    <a className={cls('rs-btn', ghost && 'rs-btn--ghost')} href={data.menuUrl}>
      <Txt sid={s.id} path={path} value={str(s.props[path]) || 'See the menu'} placeholder="Button text" />
      <SiteIcon name="arrow" size={18} className="rs-btn-arrow" />
    </a>
  );
}

/* ---------------------------------- hero ---------------------------------- */

function Hero({ s, data, editing, doc }: SectionProps) {
  const p = s.props;
  const v = variantOf(s);
  const name = doc.brand.name || data.name;
  const second = str(p.button2) || editing ? (
    <a className="rs-btn rs-btn--ghost" href={str(p.link2) || '#visit'}>
      <Txt sid={s.id} path="button2" value={str(p.button2)} placeholder="Second button (optional)" />
    </a>
  ) : null;

  const words = (
    <>
      <div data-h="" style={d(0)}><Txt sid={s.id} path="eyebrow" value={str(p.eyebrow)} className="rs-eyebrow" placeholder="Small heading" /></div>
      <div data-h="" style={d(1)}><Txt sid={s.id} path="title" value={str(p.title)} as="h1" className="rs-h1" placeholder="Your headline" /></div>
      <div data-h="" style={d(2)}><Txt sid={s.id} path="text" value={str(p.text)} as="p" className="rs-lead" multiline placeholder="A sentence about the place" /></div>
      <div className="rs-actions" data-h="" style={d(3)}>
        <MenuButton s={s} data={data} />
        {second}
      </div>
    </>
  );

  if (v === 'cover') {
    return (
      <section className={sectionClass(s, 'rs-on-photo')}>
        <div className="rs-hero-bg"><Pic sid={s.id} path="image" value={str(p.image)} priority reveal={false} width={2000} className="rs-fill" /></div>
        <div className="rs-wrap rs-hero-content">{words}</div>
        <span className="rs-scroll-cue" aria-hidden="true"><span /></span>
      </section>
    );
  }

  if (v === 'centered') {
    return (
      <section className={sectionClass(s)}>
        <div className="rs-wrap rs-hero-center">{words}</div>
        <div className="rs-wrap rs-collage">
          <Pic sid={s.id} path="image2" value={str(p.image2)} width={900} className="rs-collage-side" priority />
          <Pic sid={s.id} path="image" value={str(p.image)} width={1200} className="rs-collage-main" priority />
          <Pic sid={s.id} path="image3" value={str(p.image3)} width={900} className="rs-collage-side rs-collage-side--b" priority />
        </div>
      </section>
    );
  }

  const today = data.hoursSummary[0];
  return (
    <section className={sectionClass(s)}>
      <div className="rs-wrap rs-hero-split">
        <div className="rs-hero-words">
          {words}
          {(today || data.address) && (
            <ul className="rs-facts" data-h="" style={d(4)}>
              {today && <li><SiteIcon name="clock" size={17} /> {data.hoursSummary.length === 1 ? `${today.days} · ${today.value}` : `Open ${today.days} · ${today.value}`}</li>}
              {data.address && <li><SiteIcon name="pin" size={17} /> {data.address}</li>}
            </ul>
          )}
        </div>
        <div className="rs-hero-media" data-h="" style={d(1)}>
          <Pic sid={s.id} path="image" value={str(p.image)} priority reveal={false} width={1400} className="rs-hero-main" />
          {(str(p.image2) || editing) && (
            <Pic sid={s.id} path="image2" value={str(p.image2)} reveal={false} width={700} className="rs-hero-inset" />
          )}
          <RoundBadge text={name} />
        </div>
      </div>
    </section>
  );
}

/** The slowly turning circle of text on the split opening. */
function RoundBadge({ text }: { text: string }) {
  const label = `${text} · ${text} · `.toUpperCase();
  return (
    <span className="rs-badge" aria-hidden="true">
      <svg viewBox="0 0 120 120">
        <defs><path id="rs-circle" d="M60,60 m-46,0 a46,46 0 1,1 92,0 a46,46 0 1,1 -92,0" /></defs>
        <text><textPath href="#rs-circle" textLength="289">{label}</textPath></text>
      </svg>
      <SiteIcon name="star" size={22} />
    </span>
  );
}

/* ---------------------------------- story --------------------------------- */

function Story({ s, editing }: SectionProps) {
  const p = s.props;
  const words = (
    <div className="rs-story-text">
      <div data-r=""><Txt sid={s.id} path="eyebrow" value={str(p.eyebrow)} className="rs-eyebrow" placeholder="Small heading" /></div>
      <div data-r="" style={d(1)}><Txt sid={s.id} path="title" value={str(p.title)} as="h2" className="rs-h2" placeholder="Heading" /></div>
      <div data-r="" style={d(2)}><Txt sid={s.id} path="body" value={str(p.body)} as="div" className="rs-prose" multiline placeholder="Tell your story" /></div>
      {(str(p.signature) || editing) && (
        <div data-r="" style={d(3)}><Txt sid={s.id} path="signature" value={str(p.signature)} as="p" className="rs-signature" placeholder="Signature (optional)" /></div>
      )}
    </div>
  );
  return (
    <section className={sectionClass(s)}>
      <div className="rs-wrap rs-story-grid">
        <div className="rs-story-media">
          <Pic sid={s.id} path="image" value={str(p.image)} width={1400} className={cls('rs-story-pic', variantOf(s) === 'overlap' && 'rs-parallax')} />
        </div>
        {words}
      </div>
    </section>
  );
}

/* -------------------------------- features -------------------------------- */

function Features({ s, editing }: SectionProps) {
  const items = list<Item>(s.props.items);
  return (
    <section className={sectionClass(s)}>
      <div className="rs-wrap">
        <Head s={s} editing={editing} center />
        <ul className="rs-feature-list">
          {items.map((item, i) => (
            <li key={i} className="rs-feature rse-item" data-r="" style={d(i)}>
              <ItemTools sid={s.id} path="items" index={i} count={items.length} />
              {variantOf(s) === 'numbered'
                ? <span className="rs-feature-num">{String(i + 1).padStart(2, '0')}</span>
                : <span className="rs-feature-icon"><IconSwap sid={s.id} path={`items.${i}.icon`} value={str(item.icon)} /></span>}
              <Txt sid={s.id} path={`items.${i}.title`} value={str(item.title)} as="h3" className="rs-h3" placeholder="Title" />
              <Txt sid={s.id} path={`items.${i}.text`} value={str(item.text)} as="p" className="rs-muted" multiline placeholder="A short line" />
            </li>
          ))}
        </ul>
        <AddItem sid={s.id} path="items" count={items.length} max={6} label="Add highlight" />
      </div>
    </section>
  );
}

/* ---------------------------------- menu ---------------------------------- */

function Dish({ dish, i }: { dish: SiteDish; i: number }) {
  return (
    <li className="rs-dish" data-r="" style={d(i % 6)}>
      <div className="rs-dish-line">
        <h3 className="rs-dish-name">{dish.name}</h3>
        {dish.isVeg && <span className="rs-veg" title="Vegetarian" />}
        <span className="rs-leader" aria-hidden="true" />
        <span className="rs-price">{dish.price}</span>
      </div>
      {dish.description && <p className="rs-dish-desc">{dish.description}</p>}
    </li>
  );
}

function DishCard({ dish, category, i }: { dish: SiteDish; category: string; i: number }) {
  return (
    <li className="rs-card rs-zoom" data-r="" style={d(i % 3)}>
      <div className="rs-card-media">
        {dish.imageUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={sized(dish.imageUrl, 800)} alt="" loading="lazy" decoding="async" />
          : <span className="rs-card-letter" aria-hidden="true">{dish.name.slice(0, 1)}</span>}
        <span className="rs-card-tag">{category}</span>
      </div>
      <div className="rs-card-body">
        <div className="rs-card-top">
          <h3 className="rs-h3">{dish.name}</h3>
          <span className="rs-price">{dish.price}</span>
        </div>
        {dish.description && <p className="rs-muted rs-clamp">{dish.description}</p>}
        {dish.isVeg && <span className="rs-veg-label"><span className="rs-veg" /> Vegetarian</span>}
      </div>
    </li>
  );
}

function Menu({ s, data, editing }: SectionProps) {
  const p = s.props;
  const v = variantOf(s);
  const cats = data.menu.slice(0, int(p.categories, 3)).map((c) => ({ ...c, items: c.items.slice(0, int(p.perCategory, 4)) }));

  if (!cats.length) {
    return editing ? (
      <section className={sectionClass(s)}>
        <div className="rs-wrap"><Head s={s} editing center /><EditorNote>Add dishes to your menu and they appear here, with prices. Until then this section stays off your live site.</EditorNote></div>
      </section>
    ) : null;
  }

  const footer = (
    <div className="rs-center" data-r="">
      <MenuButton s={s} data={data} />
    </div>
  );

  if (v === 'cards') {
    const dishes = cats.flatMap((c) => c.items.map((dish) => ({ dish, category: c.name })));
    return (
      <section className={sectionClass(s)}>
        <div className="rs-wrap">
          <Head s={s} editing={editing} center />
          <ul className="rs-cards">{dishes.map(({ dish, category }, i) => <DishCard key={dish.id} dish={dish} category={category} i={i} />)}</ul>
          {footer}
        </div>
      </section>
    );
  }

  if (v === 'feature') {
    const star = cats.flatMap((c) => c.items).find((x) => x.imageUrl) ?? null;
    return (
      <section className={sectionClass(s)}>
        <div className="rs-wrap rs-menu-feature">
          <div className="rs-menu-feature-media" data-r="img">
            {star?.imageUrl
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={sized(star.imageUrl, 1000)} alt="" loading="lazy" />
              : <span className="rs-menu-word" aria-hidden="true">Menu</span>}
            {star && <span className="rs-menu-feature-tag"><span>Chef’s pick</span><strong>{star.name}</strong><em>{star.price}</em></span>}
          </div>
          <div>
            <Head s={s} editing={editing} />
            {cats.map((c, ci) => (
              <div key={ci} className="rs-menu-cat">
                <h3 className="rs-menu-cat-name" data-r="">{c.name}</h3>
                <ul className="rs-dishes">{c.items.map((dish, i) => <Dish key={dish.id} dish={dish} i={i} />)}</ul>
              </div>
            ))}
            <div data-r=""><MenuButton s={s} data={data} /></div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={sectionClass(s)}>
      <div className="rs-wrap">
        <Head s={s} editing={editing} center />
        <div className={cls('rs-menu-list', cats.length > 1 && 'rs-menu-list--cols')}>
          {cats.map((c, ci) => (
            <div key={ci} className="rs-menu-cat">
              <h3 className="rs-menu-cat-name" data-r="">{c.name}</h3>
              <ul className="rs-dishes">{c.items.map((dish, i) => <Dish key={dish.id} dish={dish} i={i} />)}</ul>
            </div>
          ))}
        </div>
        {footer}
      </div>
    </section>
  );
}

/* --------------------------------- gallery -------------------------------- */

function Gallery({ s, editing }: SectionProps) {
  const images = list<string>(s.props.images).filter((x) => typeof x === 'string' && x);
  const v = variantOf(s);
  if (!images.length && !editing) return null;

  const tiles = (copy = false) => images.map((src, i) => (
    <div key={`${copy ? 'b' : 'a'}${i}`} className="rs-tile rs-zoom rse-item" aria-hidden={copy || undefined}>
      {!copy && <ItemTools sid={s.id} path="images" index={i} count={images.length} min={0} />}
      <Pic sid={s.id} path={`images.${i}`} value={src} width={v === 'marquee' ? 700 : 1000} reveal={v !== 'marquee'} className="rs-fill" />
    </div>
  ));

  return (
    <section className={sectionClass(s)}>
      <div className="rs-wrap"><Head s={s} editing={editing} center /></div>
      {v === 'marquee' ? (
        <div className="rs-marquee">
          <div className="rs-marquee-track">{tiles()}{!editing && tiles(true)}</div>
        </div>
      ) : (
        <div className="rs-wrap"><div className={v === 'mosaic' ? 'rs-mosaic' : 'rs-grid'}>{tiles()}</div></div>
      )}
      <div className="rs-wrap rs-center"><AddItem sid={s.id} path="images" count={images.length} max={12} label="Add photo" /></div>
    </section>
  );
}

/* --------------------------------- reviews -------------------------------- */

function Stars() {
  return <span className="rs-stars" aria-label="5 stars">{'★★★★★'}</span>;
}

function Reviews({ s, editing }: SectionProps) {
  const items = list<Item>(s.props.items);
  if (!items.length && !editing) return null;
  const review = (item: Item, i: number, big = false) => (
    <figure key={i} className={cls(big ? 'rs-quote-big' : 'rs-review', 'rse-item')} data-r="" style={d(i)}>
      <ItemTools sid={s.id} path="items" index={i} count={items.length} />
      {big ? <span className="rs-quote-mark" aria-hidden="true">“</span> : <Stars />}
      <Txt sid={s.id} path={`items.${i}.quote`} value={str(item.quote)} as="blockquote" className={big ? 'rs-quote-text' : 'rs-review-text'} multiline placeholder="What they said" />
      <figcaption>
        <Txt sid={s.id} path={`items.${i}.name`} value={str(item.name)} as="strong" placeholder="Name" />
        <Txt sid={s.id} path={`items.${i}.detail`} value={str(item.detail)} className="rs-muted" placeholder="Where (optional)" />
      </figcaption>
    </figure>
  );

  if (variantOf(s) === 'spotlight') {
    const [first, ...rest] = items;
    return (
      <section className={sectionClass(s)}>
        <div className="rs-wrap rs-wrap--narrow rs-center">
          <div data-r=""><Txt sid={s.id} path="eyebrow" value={str(s.props.eyebrow)} className="rs-eyebrow" placeholder="Small heading" /></div>
          {first && review(first, 0, true)}
          {rest.length > 0 && <div className="rs-quote-more">{rest.map((item, i) => review(item, i + 1))}</div>}
          <AddItem sid={s.id} path="items" count={items.length} max={6} label="Add review" />
        </div>
      </section>
    );
  }
  return (
    <section className={sectionClass(s)}>
      <div className="rs-wrap">
        <Head s={s} editing={editing} center />
        <div className="rs-review-list">{items.map((item, i) => review(item, i))}</div>
        <div className="rs-center"><AddItem sid={s.id} path="items" count={items.length} max={6} label="Add review" /></div>
      </div>
    </section>
  );
}

/* ---------------------------------- stats --------------------------------- */

function Stats({ s }: SectionProps) {
  const items = list<Item>(s.props.items);
  return (
    <section className={sectionClass(s)}>
      <div className="rs-wrap">
        <ul className="rs-stat-list">
          {items.map((item, i) => (
            <li key={i} className="rs-stat rse-item" data-r="" style={d(i)}>
              <ItemTools sid={s.id} path="items" index={i} count={items.length} />
              <span data-count=""><Txt sid={s.id} path={`items.${i}.value`} value={str(item.value)} className="rs-stat-value" placeholder="42" /></span>
              <Txt sid={s.id} path={`items.${i}.label`} value={str(item.label)} className="rs-stat-label" placeholder="What it counts" />
            </li>
          ))}
        </ul>
        <div className="rs-center"><AddItem sid={s.id} path="items" count={items.length} max={4} label="Add number" /></div>
      </div>
    </section>
  );
}

/* ---------------------------------- offers -------------------------------- */

function Offers({ s, data, editing }: SectionProps) {
  if (!data.offers.length) {
    return editing ? (
      <section className={sectionClass(s)}>
        <div className="rs-wrap"><Head s={s} editing center /><EditorNote>You have no public offers running. This section appears on your live site whenever you do.</EditorNote></div>
      </section>
    ) : null;
  }
  if (variantOf(s) === 'banner') {
    return (
      <section className={sectionClass(s, 'rs-offers-band')}>
        <div className="rs-wrap rs-offer-banner">
          <div data-r=""><Txt sid={s.id} path="title" value={str(s.props.title)} as="h2" className="rs-h3" placeholder="Heading" /></div>
          <ul>
            {data.offers.map((o, i) => (
              <li key={i} data-r="" style={d(i + 1)}>
                <strong>{o.title}</strong>
                {o.code && <span className="rs-code">{o.code}</span>}
              </li>
            ))}
          </ul>
        </div>
      </section>
    );
  }
  return (
    <section className={sectionClass(s)}>
      <div className="rs-wrap">
        <Head s={s} editing={editing} center />
        <ul className="rs-offer-list">
          {data.offers.map((o, i) => (
            <li key={i} className="rs-offer" data-r="" style={d(i)}>
              <h3 className="rs-h3">{o.title}</h3>
              {o.description && <p className="rs-muted">{o.description}</p>}
              {o.code && <span className="rs-code">Use code <strong>{o.code}</strong></span>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ----------------------------------- cta ---------------------------------- */

function Cta({ s, data, editing }: SectionProps) {
  const p = s.props;
  const photo = variantOf(s) === 'image';
  const button = (
    <a className="rs-btn" href={str(p.link) || data.menuUrl}>
      <Txt sid={s.id} path="button" value={str(p.button) || 'Order now'} placeholder="Button text" />
      <SiteIcon name="arrow" size={18} className="rs-btn-arrow" />
    </a>
  );
  if (photo) {
    return (
      <section className={sectionClass(s, 'rs-on-photo')}>
        <div className="rs-cta-bg"><Pic sid={s.id} path="image" value={str(p.image)} reveal={false} width={2000} className="rs-fill rs-parallax" /></div>
        <div className="rs-wrap rs-wrap--narrow rs-center">
          <Head s={s} editing={editing} center />
          <div data-r="" style={d(3)}>{button}</div>
        </div>
      </section>
    );
  }
  return (
    <section className={sectionClass(s)}>
      <div className="rs-wrap rs-cta-band">
        <Head s={s} editing={editing} />
        <div data-r="" style={d(2)}>{button}</div>
      </div>
    </section>
  );
}

/* ---------------------------------- visit --------------------------------- */

function Hours({ data }: { data: SiteData }) {
  return (
    <ul className="rs-hours">
      {data.hoursSummary.map((h) => (
        <li key={h.days}><span>{h.days}</span><span className="rs-leader" aria-hidden="true" /><span className={h.value === 'Closed' ? 'rs-muted' : undefined}>{h.value}</span></li>
      ))}
    </ul>
  );
}

function Contact({ data }: { data: SiteData }) {
  return (
    <ul className="rs-contact">
      {data.address && <li><SiteIcon name="pin" size={19} /><span>{data.address}</span></li>}
      {data.phone && <li><SiteIcon name="phone" size={19} />{data.phoneHref ? <a href={data.phoneHref}>{data.phone}</a> : <span>{data.phone}</span>}</li>}
      {data.email && <li><SiteIcon name="mail" size={19} /><a href={`mailto:${data.email}`}>{data.email}</a></li>}
    </ul>
  );
}

function Visit({ s, data, editing }: SectionProps) {
  const p = s.props;
  const hasDetails = data.hoursSummary.length || data.address || data.phone || data.email;
  const directions = data.directionsUrl && (
    <a className="rs-btn" href={data.directionsUrl} target="_blank" rel="noreferrer">Get directions <SiteIcon name="arrow" size={18} className="rs-btn-arrow" /></a>
  );
  const missing = editing && !hasDetails && (
    <EditorNote>Your opening hours, address and phone number appear here. Add them under Profile in your dashboard.</EditorNote>
  );

  if (variantOf(s) === 'cards') {
    return (
      <section className={sectionClass(s)}>
        <div className="rs-wrap">
          <Head s={s} editing={editing} center />
          {missing}
          <div className="rs-visit-cards">
            {data.hoursSummary.length > 0 && <div className="rs-visit-card" data-r=""><span className="rs-visit-icon"><SiteIcon name="clock" /></span><h3 className="rs-h3">Hours</h3><Hours data={data} /></div>}
            {data.address && <div className="rs-visit-card" data-r="" style={d(1)}><span className="rs-visit-icon"><SiteIcon name="pin" /></span><h3 className="rs-h3">Find us</h3><p>{data.address}</p>{data.directionsUrl && <a className="rs-link" href={data.directionsUrl} target="_blank" rel="noreferrer">Get directions →</a>}</div>}
            {(data.phone || data.email) && <div className="rs-visit-card" data-r="" style={d(2)}><span className="rs-visit-icon"><SiteIcon name="phone" /></span><h3 className="rs-h3">Contact</h3><Contact data={{ ...data, address: null }} /></div>}
          </div>
        </div>
      </section>
    );
  }

  const map = str(p.map);
  return (
    <section className={sectionClass(s)}>
      <div className="rs-wrap rs-visit-grid">
        <div className="rs-visit-info">
          <Head s={s} editing={editing} />
          {missing}
          {data.hoursSummary.length > 0 && <div data-r="" style={d(3)}><h3 className="rs-label">Opening hours</h3><Hours data={data} /></div>}
          {(data.address || data.phone || data.email) && <div data-r="" style={d(4)}><h3 className="rs-label">Contact</h3><Contact data={data} /></div>}
          {directions && <div className="rs-actions" data-r="" style={d(5)}>{directions}</div>}
        </div>
        <div className="rs-visit-media" data-r="img">
          {map
            ? <iframe src={map} title="Map" loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="rs-map" />
            : <Pic sid={s.id} path="image" value={str(p.image)} width={1200} reveal={false} className="rs-fill" />}
        </div>
      </div>
    </section>
  );
}

/* --------------------------------- ticker --------------------------------- */

function Ticker({ s, editing }: SectionProps) {
  const items = list<Item>(s.props.items);
  const row = (copy: boolean) => items.map((item, i) => (
    <span key={`${copy}${i}`} className="rs-ticker-item rse-item" aria-hidden={copy || undefined}>
      {!copy && <ItemTools sid={s.id} path="items" index={i} count={items.length} />}
      {copy ? str(item.text) : <Txt sid={s.id} path={`items.${i}.text`} value={str(item.text)} placeholder="Word" />}
      <span className="rs-ticker-dot" aria-hidden="true">✦</span>
    </span>
  ));
  return (
    <section className={sectionClass(s)}>
      <div className="rs-ticker-strip">
        <div className="rs-ticker-track">{row(false)}{!editing && row(true)}{!editing && row(true)}</div>
      </div>
      {editing && <div className="rs-wrap rs-center"><AddItem sid={s.id} path="items" count={items.length} max={10} label="Add word" /></div>}
    </section>
  );
}

export const SECTION_VIEWS: Record<Section['type'], (props: SectionProps) => React.ReactNode> = {
  hero: Hero,
  story: Story,
  features: Features,
  menu: Menu,
  gallery: Gallery,
  reviews: Reviews,
  stats: Stats,
  offers: Offers,
  cta: Cta,
  visit: Visit,
  ticker: Ticker,
};
