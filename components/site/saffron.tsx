/**
 * Saffron Road - cream, terracotta and marigold.
 *
 * Signature: arched photographs and an ornamental rule between sections,
 * laid out symmetrically about the centre line.
 */
import { IMG, FONTS, Photo, StructuredData, accentVars, navLinks, type TemplateProps } from './kit';

/** A row of diamonds. The one piece of ornament the whole template leans on. */
function Ornament({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden className={`flex items-center justify-center gap-2 ${className}`}>
      <span className="h-px w-16 bg-amber-900/25" />
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 rotate-45 bg-[var(--s-accent)]"
          style={{ opacity: i === 1 ? 1 : 0.45 }}
        />
      ))}
      <span className="h-px w-16 bg-amber-900/25" />
    </div>
  );
}

export function SaffronTemplate({ view }: TemplateProps) {
  const nav = navLinks(view);

  return (
    <div
      className="min-h-dvh bg-[#fdf6ec] text-[#3d2317]"
      style={{ ...accentVars(view, '#c6522b'), fontFamily: FONTS.sans }}
    >
      <StructuredData view={view} />

      <nav aria-label="Main navigation" className="sticky top-0 z-20 border-b border-amber-900/10 bg-[#fdf6ec]/92 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4 sm:px-10">
          <a href="#top" className="flex items-center gap-3">
            {view.logoUrl && (
              <Photo src={view.logoUrl} alt="" className="h-10 w-10 rounded-full" />
            )}
            <span
              className="text-[19px] font-bold tracking-tight"
              style={{ fontFamily: FONTS.serif }}
            >
              {view.name}
            </span>
          </a>
          <ul className="hidden items-center gap-8 text-[14px] font-medium text-[#6b4430] sm:flex">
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
            className="rounded-full bg-[var(--s-accent)] px-5 py-2.5 text-[13.5px] font-bold text-[var(--s-on-accent)] shadow-sm transition-transform hover:-translate-y-0.5"
          >
            Order now
          </a>
        </div>
      </nav>

      <main id="site-content" tabIndex={-1}>
        {/* ------------------------------- hero ------------------------------ */}
        <header id="top" className="mx-auto max-w-4xl px-6 pb-4 pt-16 text-center sm:px-10 sm:pt-24">
          {view.eyebrow && <p className="website-eyebrow">{view.eyebrow}</p>}
          <h1
            className="mt-6 text-[clamp(2.4rem,6.5vw,4.6rem)] font-bold leading-[1.04] tracking-[-0.015em]"
            style={{ fontFamily: FONTS.serif }}
          >
            {view.headline}
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-[17.5px] leading-relaxed text-[#6b4430]">
            {view.subline}
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-4">
            <a
              href={view.menuUrl}
              className="rounded-full bg-[var(--s-accent)] px-8 py-4 text-[14px] font-bold text-[var(--s-on-accent)] shadow-md transition-transform hover:-translate-y-0.5"
            >
              {view.ctaLabel}
            </a>
            {view.bookingUrl && (
              <a
                href={view.bookingUrl}
                className="rounded-full border-2 border-[var(--s-accent)] px-8 py-4 text-[14px] font-bold text-[var(--s-accent)]"
              >
                {view.bookingLabel}
              </a>
            )}
          </div>

          {/* The arch. The template's one strong shape. */}
          <div className="mt-14 overflow-hidden rounded-t-[14rem] border-[6px] border-white shadow-xl">
            <Photo
              src={view.heroImage}
              alt=""
              priority
              className="aspect-[4/3] w-full sm:aspect-[16/9]"
            />
          </div>
        </header>

        {/* ------------------------------ offers ----------------------------- */}
        {view.has.offers && (
          <section className="mx-auto max-w-5xl px-6 pt-16 sm:px-10">
            <ul className="grid gap-4 sm:grid-cols-3">
              {view.offers.map((o, oi) => (
                <li
                  key={oi}
                  className="rounded-2xl border border-dashed border-[var(--s-accent)]/45 bg-white/70 p-5 text-center"
                >
                  <p className="text-[16px] font-bold text-[var(--s-accent)]">{o.title}</p>
                  {o.description && (
                    <p className="mt-1.5 text-[14px] leading-relaxed text-[#6b4430]">
                      {o.description}
                    </p>
                  )}
                  {o.code && (
                    <p className="mt-3 inline-block rounded-md bg-amber-100 px-3 py-1 text-[12.5px] font-bold uppercase tracking-[0.14em] text-[#6b4430]">
                      {o.code}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <Ornament className="py-16" />

        {/* ------------------------------- story ----------------------------- */}
        {view.has.about && (
          <section id="story" className="mx-auto max-w-2xl px-6 text-center sm:px-10">
            <h2
              className="text-[clamp(1.9rem,4.2vw,2.9rem)] font-bold"
              style={{ fontFamily: FONTS.serif }}
            >
              {view.aboutTitle}
            </h2>
            <div
              className="mt-7 space-y-5 text-[18px] leading-[1.75] text-[#5a3a28]"
              style={{ fontFamily: FONTS.serif }}
            >
              {view.aboutBody.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            {view.aboutImage && <Photo src={view.aboutImage} alt="" className="mt-8 aspect-[16/9] w-full" width={IMG.story} />}
          </section>
        )}

        {/* ----------------------------- highlights -------------------------- */}
        {view.has.highlights && (
          <section className="mx-auto max-w-5xl px-6 py-20 sm:px-10">
            <ul className="grid gap-10 sm:grid-cols-3">
              {view.highlights.map((h, hi) => (
                <li key={hi} className="text-center">
                  <span
                    aria-hidden
                    className="mx-auto mb-5 flex h-14 w-14 rotate-45 items-center justify-center rounded-lg bg-[var(--s-accent)]/12"
                  >
                    <span className="h-3 w-3 -rotate-45 rounded-full bg-[var(--s-accent)]" />
                  </span>
                  <h3 className="text-[18px] font-bold">{h.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#6b4430]">{h.body}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ------------------------------- menu ------------------------------ */}
        {view.has.menu && (
          <section id="menu" className="bg-[#f6ead7] py-20">
            <div className="mx-auto max-w-5xl px-6 sm:px-10">
              <h2
                className="text-center text-[clamp(1.9rem,4.2vw,2.9rem)] font-bold"
                style={{ fontFamily: FONTS.serif }}
              >
                {view.menuTitle ?? 'What we cook'}
              </h2>
              <Ornament className="mt-5" />

              <div className="mt-12 space-y-12">
                {view.menu.map((section, si) => (
                  <div key={si}>
                    <h3 className="mb-5 text-center text-[12.5px] font-bold uppercase tracking-[0.3em] text-[var(--s-accent)]">
                      {section.name}
                    </h3>
                    <ul className="grid gap-4 sm:grid-cols-2">
                      {section.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex gap-4 rounded-2xl bg-white/80 p-4 shadow-sm"
                        >
                          <Photo
                            src={item.imageUrl}
                            alt=""
                            className="h-20 w-20 shrink-0 rounded-xl"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-3">
                              <h4 className="flex items-center gap-2 text-[16.5px] font-semibold">
                                {item.name}
                                <span
                                  title={item.isVeg ? 'Vegetarian' : 'Non-vegetarian'}
                                  className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center border ${
                                    item.isVeg ? 'border-green-700' : 'border-red-700'
                                  }`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      item.isVeg ? 'bg-green-700' : 'bg-red-700'
                                    }`}
                                  />
                                </span>
                              </h4>
                              <span className="shrink-0 text-[15.5px] font-bold text-[var(--s-accent)]">
                                {item.price}
                              </span>
                            </div>
                            {item.description && (
                              <p className="mt-1 text-[14px] leading-relaxed text-[#6b4430]">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <p className="mt-12 text-center">
                <a
                  href={view.menuUrl}
                  className="rounded-full bg-[#3d2317] px-8 py-4 text-[14px] font-bold text-amber-50"
                >
                  See all {view.dishCount} dishes
                </a>
              </p>
            </div>
          </section>
        )}

        {/* ------------------------------ gallery ---------------------------- */}
        {view.has.gallery && (
          <section id="gallery" className="mx-auto max-w-6xl px-6 py-20 sm:px-10">
            <h2 className="website-section-heading">{view.galleryTitle ?? 'Gallery'}</h2>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {view.gallery.map((src, i) => (
                <li key={src + i} className="overflow-hidden rounded-t-[6rem] border-4 border-white shadow-md">
                  <Photo src={src} width={IMG.gallery} alt="" className="aspect-[3/4] w-full" />
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ------------------------------- quote ----------------------------- */}
        {view.quote && (
          <section className="bg-[var(--s-accent)] py-20 text-center text-[var(--s-on-accent)]">
            <div className="mx-auto max-w-2xl px-6 sm:px-10">
              <blockquote
                className="text-[clamp(1.4rem,3.4vw,2.1rem)] leading-snug"
                style={{ fontFamily: FONTS.serif }}
              >
                “{view.quote.text}”
              </blockquote>
              {view.quote.by && <p className="mt-6 text-[12.5px] font-bold uppercase tracking-[0.26em] text-amber-100/80">{view.quote.by}</p>}
            </div>
          </section>
        )}

        {/* ------------------------------- visit ----------------------------- */}
        {view.has.visit && (
          <section id="visit" className="mx-auto max-w-6xl px-6 py-20 sm:px-10">
            <div className="grid gap-12 md:grid-cols-2 md:items-start">
              <div>
                <h2
                  className="text-[clamp(1.8rem,4vw,2.6rem)] font-bold"
                  style={{ fontFamily: FONTS.serif }}
                >
                  {view.visitTitle ?? 'Come and eat'}
                </h2>

                {view.has.hours && (
                  <ul className="mt-7 divide-y divide-amber-900/10 border-y border-amber-900/10">
                    {view.hoursSummary.map((h) => (
                      <li key={h.days} className="flex justify-between gap-4 py-3 text-[15.5px]">
                        <span className="font-medium">{h.days}</span>
                        <span className="text-[#6b4430]">{h.value}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {view.has.contact && (
                  <address className="mt-7 space-y-2 not-italic text-[16px] leading-relaxed text-[#5a3a28]">
                    {view.address && <p>{view.address}</p>}
                    {view.phoneHref && (
                      <p>
                        <a href={view.phoneHref} className="font-semibold text-[var(--s-accent)]">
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
                )}

                {view.socials.length > 0 && (
                  <ul className="mt-7 flex flex-wrap gap-3">
                    {view.socials.map((s) => (
                      <li key={s.key}>
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-full border border-amber-900/20 px-4 py-2 text-[13.5px] font-semibold hover:border-[var(--s-accent)] hover:text-[var(--s-accent)]"
                        >
                          {s.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {view.has.map ? (
                <iframe
                  src={view.mapEmbedUrl ?? ''}
                  title={`Map to ${view.name}`}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="aspect-square w-full rounded-3xl border-4 border-white shadow-lg"
                />
              ) : (
                <Photo
                  src={view.gallery[2] ?? view.heroImage}
                  alt=""
                  className="aspect-square w-full rounded-3xl border-4 border-white shadow-lg"
                />
              )}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-amber-900/10 px-6 py-8 text-center text-[13.5px] text-[#8a6349] sm:px-10">
        © {view.year} {view.name}
        {view.directionsUrl && (
          <>
            {' · '}
            <a href={view.directionsUrl} target="_blank" rel="noreferrer" className="underline underline-offset-4">
              Directions
            </a>
          </>
        )}
      </footer>
    </div>
  );
}
