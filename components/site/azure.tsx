/**
 * Azure Coast - whitewashed walls, sea blue, photographs given room.
 *
 * Signature: alternating full-width image and text rows, wide letter-spaced
 * labels, and a light serif that stays out of the photographs' way.
 */
import { IMG, FONTS, Photo, StructuredData, accentVars, navLinks, type TemplateProps } from './kit';

const Label = ({ children }: { children: React.ReactNode }) => (
  <p className="text-[11.5px] font-semibold uppercase tracking-[0.34em] text-[var(--s-accent)]">
    {children}
  </p>
);

export function AzureTemplate({ view }: TemplateProps) {
  const nav = navLinks(view);

  return (
    <div
      className="min-h-dvh bg-[#f7fbfd] text-[#13353f]"
      style={{ ...accentVars(view, '#2a7fa8'), fontFamily: FONTS.sans }}
    >
      <StructuredData view={view} />

      <nav aria-label="Main navigation" className="border-b border-[#13353f]/8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-5 px-6 py-5 sm:px-10">
          <a href="#top" className="flex items-center gap-3">
            {view.logoUrl && (
              <Photo src={view.logoUrl} alt="" className="h-10 w-10 rounded-full" />
            )}
            <span
              className="text-[19px] font-normal tracking-[0.02em]"
              style={{ fontFamily: FONTS.serif }}
            >
              {view.name}
            </span>
          </a>
          <ul className="hidden items-center gap-8 text-[12px] font-semibold uppercase tracking-[0.2em] text-[#13353f]/50 sm:flex">
            {nav.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="hover:text-[var(--s-accent)]">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <a
            href={view.menuUrl}
            className="rounded-sm bg-[var(--s-accent)] px-5 py-2.5 text-[12.5px] font-semibold uppercase tracking-[0.14em] text-[var(--s-on-accent)]"
          >
            Order
          </a>
        </div>
      </nav>

      <main id="site-content" tabIndex={-1}>
        {/* ------------------------------- hero ------------------------------ */}
        <header id="top">
          <div className="mx-auto max-w-3xl px-6 py-20 text-center sm:px-10 sm:py-28">
            {view.eyebrow && <Label>{view.eyebrow}</Label>}
            <h1
              className="mt-7 text-[clamp(2.3rem,6vw,4.4rem)] font-normal leading-[1.08] tracking-[-0.015em]"
              style={{ fontFamily: FONTS.serif }}
            >
              {view.headline}
            </h1>
            <p className="mx-auto mt-7 max-w-xl text-[17px] leading-[1.8] text-[#13353f]/65">
              {view.subline}
            </p>
            <div className="mt-10 flex flex-wrap justify-center gap-4">
              <a
                href={view.menuUrl}
                className="rounded-sm bg-[#13353f] px-8 py-4 text-[13px] font-semibold uppercase tracking-[0.16em] text-white"
              >
                {view.ctaLabel}
              </a>
              {view.bookingUrl && (
                <a
                  href={view.bookingUrl}
                  className="rounded-sm border border-[#13353f]/25 px-8 py-4 text-[13px] font-semibold uppercase tracking-[0.16em]"
                >
                  {view.bookingLabel}
                </a>
              )}
            </div>
          </div>

          <Photo src={view.heroImage} alt="" priority className="h-[56vh] w-full" />
        </header>

        {/* ------------------------------ offers ----------------------------- */}
        {view.has.offers && (
          <section className="bg-[#eaf4f9]">
            <ul className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-12 gap-y-2 px-6 py-5 sm:px-10">
              {view.offers.map((o, oi) => (
                <li key={oi} className="text-[14.5px] text-[#13353f]/75">
                  <span className="font-semibold text-[#13353f]">{o.title}</span>
                  {o.code && (
                    <span className="ml-2 text-[12.5px] font-semibold uppercase tracking-[0.14em] text-[var(--s-accent)]">
                      {o.code}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ------------------------------- story ----------------------------- */}
        {view.has.about && (
          <section id="story" className="mx-auto max-w-6xl px-6 py-24 sm:px-10">
            <div className="grid gap-14 md:grid-cols-2 md:items-center">
              <div>
                <h2 className="text-[clamp(1.8rem,4vw,2.7rem)] leading-tight" style={{ fontFamily: FONTS.display }}>
                    {view.aboutTitle}
                  </h2>
                <div
                  className="mt-6 space-y-6 text-[18px] leading-[1.85] text-[#13353f]/80"
                  style={{ fontFamily: FONTS.serif }}
                >
                  {view.aboutBody.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              </div>
              <Photo src={view.aboutImage} alt="" className="aspect-[4/5] w-full" />
            </div>
          </section>
        )}

        {/* ----------------------------- highlights -------------------------- */}
        {view.has.highlights && (
          <section className="border-y border-[#13353f]/8 bg-white">
            <ul className="mx-auto grid max-w-6xl gap-12 px-6 py-16 sm:grid-cols-3 sm:px-10">
              {view.highlights.map((h, hi) => (
                <li key={hi}>
                  <span aria-hidden className="mb-5 block h-px w-10 bg-[var(--s-accent)]" />
                  <h3
                    className="text-[20px] font-normal"
                    style={{ fontFamily: FONTS.serif }}
                  >
                    {h.title}
                  </h3>
                  <p className="mt-3 text-[15px] leading-[1.85] text-[#13353f]/60">{h.body}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ------------------------------- menu ------------------------------ */}
        {view.has.menu && (
          <section id="menu" className="mx-auto max-w-6xl px-6 py-24 sm:px-10">
            <div className="text-center">
              <Label>The kitchen</Label>
              <h2
                className="mt-5 text-[clamp(1.9rem,4.4vw,3rem)] font-normal"
                style={{ fontFamily: FONTS.serif }}
              >
                {view.menuTitle ?? 'What is good today'}
              </h2>
            </div>

            <div className="mt-14 space-y-16">
              {view.menu.map((section, si) => (
                <div
                  key={si}
                  className={`grid gap-10 md:grid-cols-[1fr_1.4fr] md:items-center ${
                    si % 2 === 1 ? 'md:[&>*:first-child]:order-2' : ''
                  }`}
                >
                  <Photo
                    src={section.items.find((i) => i.imageUrl)?.imageUrl ?? view.gallery[si] ?? null}
                    alt=""
                    className="aspect-[4/3] w-full"
                  />
                  <div>
                    <Label>{section.name}</Label>
                    <ul className="mt-6 divide-y divide-[#13353f]/8">
                      {section.items.map((item) => (
                        <li key={item.id} className="flex items-start justify-between gap-5 py-4">
                          <div className="min-w-0">
                            <h4
                              className="text-[18px] font-normal"
                              style={{ fontFamily: FONTS.serif }}
                            >
                              {item.name}
                            </h4>
                            {item.description && (
                              <p className="mt-1 text-[14.5px] leading-relaxed text-[#13353f]/55">
                                {item.description}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 pt-1 text-[15px] font-semibold text-[var(--s-accent)]">
                            {item.price}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>

            <p className="mt-14 text-center">
              <a
                href={view.menuUrl}
                className="text-[12.5px] font-semibold uppercase tracking-[0.2em] text-[var(--s-accent)] underline decoration-1 underline-offset-[8px]"
              >
                All {view.dishCount} dishes · order from your table
              </a>
            </p>
          </section>
        )}

        {/* ------------------------------ gallery ---------------------------- */}
        {view.has.gallery && (
          <section id="gallery" className="grid grid-cols-2 gap-2 px-2 sm:grid-cols-4">
            <h2 className="website-section-heading">{view.galleryTitle ?? 'Gallery'}</h2>
            {view.gallery.map((src, i) => (
              <Photo key={src + i} src={src} width={IMG.gallery} alt="" className="aspect-[3/4] w-full" />
            ))}
          </section>
        )}

        {/* ------------------------------- quote ----------------------------- */}
        {view.quote && (
          <section className="mx-auto max-w-3xl px-6 py-24 text-center sm:px-10">
            <blockquote
              className="text-[clamp(1.4rem,3.4vw,2.2rem)] font-normal italic leading-[1.5] text-[#13353f]/85"
              style={{ fontFamily: FONTS.serif }}
            >
              “{view.quote.text}”
            </blockquote>
            {view.quote.by && <p className="mt-7 text-[11.5px] font-semibold uppercase tracking-[0.3em] text-[var(--s-accent)]">{view.quote.by}</p>}
          </section>
        )}

        {/* ------------------------------- visit ----------------------------- */}
        {view.has.visit && (
          <section id="visit" className="border-t border-[#13353f]/8 bg-white">
            <h2 className="website-section-heading">{view.visitTitle ?? 'Visit'}</h2>
            <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 sm:px-10 md:grid-cols-[1fr_1fr_1.2fr]">
              {view.has.hours && (
                <div>
                  <Label>Hours</Label>
                  <ul className="mt-5 space-y-2.5">
                    {view.hoursSummary.map((h) => (
                      <li key={h.days} className="flex justify-between gap-4 text-[14.5px]">
                        <span className="text-[#13353f]/55">{h.days}</span>
                        <span>{h.value}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {view.has.contact && (
                <div>
                  <Label>Visit</Label>
                  <address className="mt-5 space-y-2 not-italic text-[15px] leading-[1.8] text-[#13353f]/75">
                    {view.address && <p>{view.address}</p>}
                    {view.phoneHref && (
                      <p>
                        <a href={view.phoneHref} className="font-semibold text-[#13353f]">
                          {view.phone}
                        </a>
                      </p>
                    )}
                    {view.email && (
                      <p>
                        <a href={`mailto:${view.email}`} className="underline underline-offset-4">
                          {view.email}
                        </a>
                      </p>
                    )}
                  </address>
                  {view.socials.length > 0 && (
                    <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5">
                      {view.socials.map((s) => (
                        <li key={s.key}>
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[12.5px] font-semibold uppercase tracking-[0.16em] text-[#13353f]/55 hover:text-[var(--s-accent)]"
                          >
                            {s.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                  {view.directionsUrl && (
                    <a
                      href={view.directionsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-5 inline-block text-[12.5px] font-semibold uppercase tracking-[0.16em] text-[var(--s-accent)]"
                    >
                      Directions →
                    </a>
                  )}
                </div>
              )}

              {view.has.map ? (
                <iframe
                  src={view.mapEmbedUrl ?? ''}
                  title={`Map to ${view.name}`}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="aspect-[4/3] w-full border border-[#13353f]/10"
                />
              ) : (
                <Photo
                  src={view.gallery[4] ?? view.heroImage}
                  alt=""
                  className="aspect-[4/3] w-full"
                />
              )}
            </div>
          </section>
        )}
      </main>

      <footer className="px-6 py-8 text-center text-[13px] text-[#13353f]/45 sm:px-10">
        © {view.year} {view.name}
      </footer>
    </div>
  );
}
