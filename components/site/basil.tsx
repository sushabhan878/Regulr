/**
 * Basil & Stone - a trattoria: cream paper, deep green ink.
 *
 * Signature: a split hero, double rules, and a menu set in two columns the way
 * a laminated card on the table is.
 */
import { IMG, FONTS, Photo, StructuredData, accentVars, navLinks, type TemplateProps } from './kit';

/** The double rule this template uses instead of a plain border. */
const DoubleRule = ({ className = '' }: { className?: string }) => (
  <div aria-hidden className={`space-y-[3px] ${className}`}>
    <div className="h-[2px] bg-[#1f3425]/80" />
    <div className="h-px bg-[#1f3425]/40" />
  </div>
);

export function BasilTemplate({ view }: TemplateProps) {
  const nav = navLinks(view);

  return (
    <div
      className="min-h-dvh bg-[#fbf8f1] text-[#1f3425]"
      style={{ ...accentVars(view, '#2f6b40'), fontFamily: FONTS.sans }}
    >
      <StructuredData view={view} />

      <nav aria-label="Main navigation" className="mx-auto max-w-6xl px-6 pt-6 sm:px-10">
        <div className="flex items-center justify-between gap-5 pb-4">
          <a href="#top" className="flex items-center gap-3">
            {view.logoUrl && (
              <Photo src={view.logoUrl} alt="" className="h-11 w-11 rounded-sm" />
            )}
            <span className="leading-tight">
              <span
                className="block text-[20px] font-bold italic tracking-tight"
                style={{ fontFamily: FONTS.serif }}
              >
                {view.name}
              </span>
            </span>
          </a>
          <ul className="hidden items-center gap-7 text-[13.5px] font-semibold uppercase tracking-[0.1em] sm:flex">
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
            className="bg-[var(--s-accent)] px-5 py-2.5 text-[13px] font-bold uppercase tracking-[0.1em] text-[var(--s-on-accent)]"
          >
            Order
          </a>
        </div>
        <DoubleRule />
      </nav>

      <main id="site-content" tabIndex={-1}>
        {/* ------------------------------- hero ------------------------------ */}
        <header id="top" className="mx-auto max-w-6xl px-6 py-16 sm:px-10">
          <div className="grid gap-12 md:grid-cols-2 md:items-center">
            <div>
              {view.eyebrow && <p className="website-eyebrow">{view.eyebrow}</p>}
              <h1
                className="mt-5 text-[clamp(2.3rem,5.6vw,4.2rem)] font-bold italic leading-[1.02] tracking-[-0.02em]"
                style={{ fontFamily: FONTS.serif }}
              >
                {view.headline}
              </h1>
              <p className="mt-6 max-w-md text-[17px] leading-relaxed text-[#1f3425]/70">
                {view.subline}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href={view.menuUrl}
                  className="bg-[#1f3425] px-7 py-4 text-[13.5px] font-bold uppercase tracking-[0.12em] text-[#fbf8f1]"
                >
                  {view.ctaLabel}
                </a>
                {view.bookingUrl && (
                  <a
                    href={view.bookingUrl}
                    className="border-2 border-[#1f3425] px-7 py-4 text-[13.5px] font-bold uppercase tracking-[0.12em]"
                  >
                    {view.bookingLabel}
                  </a>
                )}
              </div>
              {view.has.hours && (
                <p className="mt-8 text-[14px] text-[#1f3425]/60">
                  {view.hoursSummary[0]?.days} · {view.hoursSummary[0]?.value}
                </p>
              )}
            </div>

            <div className="relative">
              <Photo
                src={view.heroImage}
                alt=""
                priority
                className="aspect-[4/5] w-full"
              />
              {/* A small offset frame: the one bit of visual wit here. */}
              <span
                aria-hidden
                className="pointer-events-none absolute -bottom-3 -right-3 h-full w-full border-2 border-[var(--s-accent)]"
              />
            </div>
          </div>
        </header>

        {/* ------------------------------ offers ----------------------------- */}
        {view.has.offers && (
          <section className="bg-[#1f3425] text-[#fbf8f1]">
            <ul className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-12 gap-y-2 px-6 py-5 sm:px-10">
              {view.offers.map((o, oi) => (
                <li key={oi} className="text-[14.5px]">
                  <span className="font-bold italic" style={{ fontFamily: FONTS.serif }}>
                    {o.title}
                  </span>
                  {o.code && (
                    <span className="ml-2 border border-[#fbf8f1]/35 px-2 py-0.5 text-[11.5px] font-bold uppercase tracking-[0.14em]">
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
          <section id="story" className="mx-auto max-w-6xl px-6 py-20 sm:px-10">
            <DoubleRule className="mb-10" />
            <div className="grid gap-10 md:grid-cols-[1fr_1.4fr]">
              <h2
                className="text-[clamp(1.8rem,4vw,2.7rem)] font-bold italic leading-tight"
                style={{ fontFamily: FONTS.serif }}
              >
                {view.aboutTitle}
              </h2>
              <div className="columns-1 gap-10 text-[16.5px] leading-[1.8] text-[#1f3425]/80 sm:columns-2">
                {view.aboutBody.map((p, i) => (
                  <p key={i} className="mb-5">
                    {p}
                  </p>
                ))}
              </div>
            </div>
            {view.aboutImage && <Photo src={view.aboutImage} alt="" className="mt-8 aspect-[16/9] w-full" width={IMG.story} />}
          </section>
        )}

        {/* ----------------------------- highlights -------------------------- */}
        {view.has.highlights && (
          <section className="mx-auto max-w-6xl px-6 pb-20 sm:px-10">
            <ul className="grid gap-px bg-[#1f3425]/15 sm:grid-cols-3">
              {view.highlights.map((h, hi) => (
                <li key={hi} className="bg-[#fbf8f1] p-7">
                  <h3
                    className="text-[20px] font-bold italic"
                    style={{ fontFamily: FONTS.serif }}
                  >
                    {h.title}
                  </h3>
                  <p className="mt-2.5 text-[15px] leading-relaxed text-[#1f3425]/65">
                    {h.body}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ------------------------------- menu ------------------------------ */}
        {view.has.menu && (
          <section id="menu" className="bg-[#f2eee2] py-20">
            <div className="mx-auto max-w-4xl px-6 sm:px-10">
              <div className="border-2 border-[#1f3425] bg-[#fbf8f1] p-8 sm:p-12">
                <h2
                  className="text-center text-[clamp(1.8rem,4vw,2.6rem)] font-bold italic"
                  style={{ fontFamily: FONTS.serif }}
                >
                  {view.menuTitle ?? 'Il Menu'}
                </h2>
                <DoubleRule className="mx-auto mt-5 w-28" />

                <div className="mt-10 space-y-10">
                  {view.menu.map((section, si) => (
                    <div key={si}>
                      <h3 className="mb-4 text-[12px] font-bold uppercase tracking-[0.26em] text-[var(--s-accent)]">
                        {section.name}
                      </h3>
                      <ul className="grid gap-x-10 gap-y-4 sm:grid-cols-2">
                        {section.items.map((item) => (
                          <li key={item.id}>
                            <div className="flex items-baseline justify-between gap-3">
                              <span className="text-[16.5px] font-semibold">{item.name}</span>
                              <span
                                className="shrink-0 text-[15.5px] font-bold"
                                style={{ fontFamily: FONTS.serif }}
                              >
                                {item.price}
                              </span>
                            </div>
                            {item.description && (
                              <p className="mt-0.5 text-[14px] italic leading-snug text-[#1f3425]/55">
                                {item.description}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                <p className="mt-10 text-center text-[14px] text-[#1f3425]/60">
                  <a href={view.menuUrl} className="font-semibold underline underline-offset-4">
                    All {view.dishCount} dishes, and order from the table
                  </a>
                </p>
              </div>
            </div>
          </section>
        )}

        {/* ------------------------------ gallery ---------------------------- */}
        {view.has.gallery && (
          <section id="gallery" className="mx-auto max-w-6xl px-6 py-20 sm:px-10">
            <h2 className="website-section-heading">{view.galleryTitle ?? 'Gallery'}</h2>
            <ul className="grid grid-cols-2 gap-5 sm:grid-cols-4">
              {view.gallery.map((src, i) => (
                <li key={src + i} className="border-2 border-[#1f3425] p-1.5">
                  <Photo src={src} width={IMG.gallery} alt="" className="aspect-square w-full" />
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ------------------------------- quote ----------------------------- */}
        {view.quote && (
          <section className="mx-auto max-w-3xl px-6 pb-20 text-center sm:px-10">
            <DoubleRule className="mx-auto mb-10 w-28" />
            <blockquote
              className="text-[clamp(1.4rem,3.2vw,2rem)] font-bold italic leading-snug"
              style={{ fontFamily: FONTS.serif }}
            >
              “{view.quote.text}”
            </blockquote>
            {view.quote.by && <p className="mt-5 text-[12px] font-bold uppercase tracking-[0.24em] text-[var(--s-accent)]">{view.quote.by}</p>}
          </section>
        )}

        {/* ------------------------------- visit ----------------------------- */}
        {view.has.visit && (
          <section id="visit" className="bg-[#1f3425] py-20 text-[#fbf8f1]">
            <h2 className="website-section-heading">{view.visitTitle ?? 'Visit'}</h2>
            <div className="mx-auto grid max-w-6xl gap-10 px-6 sm:px-10 md:grid-cols-3">
              {view.has.hours && (
                <div>
                  <h3 className="text-[12px] font-bold uppercase tracking-[0.26em] text-[#9bc4a6]">
                    Orari
                  </h3>
                  <ul className="mt-5 space-y-2.5">
                    {view.hoursSummary.map((h) => (
                      <li key={h.days} className="flex justify-between gap-4 text-[14.5px]">
                        <span className="text-[#fbf8f1]/60">{h.days}</span>
                        <span>{h.value}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {view.has.contact && (
                <div>
                  <h3 className="text-[12px] font-bold uppercase tracking-[0.26em] text-[#9bc4a6]">
                    Dove siamo
                  </h3>
                  <address className="mt-5 space-y-2 not-italic text-[15px] leading-relaxed">
                    {view.address && <p className="text-[#fbf8f1]/80">{view.address}</p>}
                    {view.phoneHref && (
                      <p>
                        <a href={view.phoneHref} className="font-semibold hover:underline">
                          {view.phone}
                        </a>
                      </p>
                    )}
                    {view.email && (
                      <p>
                        <a href={`mailto:${view.email}`} className="hover:underline">
                          {view.email}
                        </a>
                      </p>
                    )}
                  </address>
                </div>
              )}

              <div>
                {view.has.map ? (
                  <iframe
                    src={view.mapEmbedUrl ?? ''}
                    title={`Map to ${view.name}`}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="aspect-[4/3] w-full border-2 border-[#fbf8f1]/25"
                  />
                ) : (
                  <>
                    <h3 className="text-[12px] font-bold uppercase tracking-[0.26em] text-[#9bc4a6]">
                      Seguici
                    </h3>
                    <ul className="mt-5 flex flex-wrap gap-2.5">
                      {view.socials.map((s) => (
                        <li key={s.key}>
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noreferrer"
                            className="border border-[#fbf8f1]/30 px-3.5 py-2 text-[13px] font-semibold hover:bg-[#fbf8f1]/10"
                          >
                            {s.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                    {view.directionsUrl && (
                      <a
                        href={view.directionsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-5 inline-block text-[13.5px] font-bold uppercase tracking-[0.12em] text-[#9bc4a6]"
                      >
                        Directions →
                      </a>
                    )}
                  </>
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="px-6 py-8 text-center text-[13.5px] text-[#1f3425]/55 sm:px-10">
        © {view.year} {view.name}
      </footer>
    </div>
  );
}
