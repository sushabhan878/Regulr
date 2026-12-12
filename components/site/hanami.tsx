/**
 * Hanami - paper white, one vermilion mark, a strict grid.
 *
 * Signature: numbered sections with a vertical label running down the left
 * margin, hairline rules, and a single red seal. Nothing is centred and
 * nothing is rounded.
 */
import { IMG, FONTS, Photo, StructuredData, accentVars, navLinks, type TemplateProps } from './kit';

/** The vertical section label. The template's whole structural idea. */
function Marker({ label }: { label: string }) {
  return (
    <div className="flex shrink-0 items-start gap-3">
      <span
        className="hidden text-[10.5px] uppercase tracking-[0.42em] text-[#1c1c1b]/40 sm:block"
        style={{ writingMode: 'vertical-rl' }}
      >
        {label}
      </span>
    </div>
  );
}

export function HanamiTemplate({ view }: TemplateProps) {
  const nav = navLinks(view);

  return (
    <div
      className="min-h-dvh bg-[#faf9f7] text-[#1c1c1b]"
      style={{ ...accentVars(view, '#c9372c'), fontFamily: FONTS.sans }}
    >
      <StructuredData view={view} />

      <nav aria-label="Main navigation" className="border-b border-[#1c1c1b]/10">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-5 sm:px-12">
          <a href="#top" className="flex items-center gap-3">
            {view.logoUrl && <Photo src={view.logoUrl} alt="" className="h-8 w-8" />}
            <span className="text-[15.5px] font-semibold tracking-[0.04em]">
              {view.name}
            </span>
          </a>
          <ul className="ml-auto hidden items-center gap-8 text-[12px] uppercase tracking-[0.2em] text-[#1c1c1b]/50 sm:flex">
            {nav.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="hover:text-[#1c1c1b]">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <a
            href={view.menuUrl}
            className="ml-auto bg-[var(--s-accent)] px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-[var(--s-on-accent)] sm:ml-0"
          >
            Order
          </a>
        </div>
      </nav>

      <main id="site-content" tabIndex={-1}>
        {/* ------------------------------- hero ------------------------------ */}
        <header id="top" className="mx-auto max-w-6xl px-6 sm:px-12">
          <div className="grid items-stretch gap-0 border-b border-[#1c1c1b]/10 md:grid-cols-[1.1fr_1fr]">
            <div className="flex flex-col justify-center py-16 pr-0 md:py-24 md:pr-14">
              {/* The seal. */}
              <span
                aria-hidden
                className="mb-9 flex h-12 w-12 items-center justify-center rounded-full border-2 border-[var(--s-accent)]"
              >
                <span className="h-2 w-2 rounded-full bg-[var(--s-accent)]" />
              </span>
              {view.eyebrow && <p className="website-eyebrow">{view.eyebrow}</p>}
              <h1 className="text-[clamp(2.1rem,5.2vw,3.9rem)] font-medium leading-[1.14] tracking-[-0.01em]">
                {view.headline}
              </h1>
              <p className="mt-7 max-w-md text-[15.5px] leading-[2.05] text-[#1c1c1b]/60">
                {view.subline}
              </p>
              <div className="mt-10 flex flex-wrap items-center gap-6">
                <a
                  href={view.menuUrl}
                  className="bg-[#1c1c1b] px-7 py-3.5 text-[12.5px] font-semibold uppercase tracking-[0.18em] text-[#faf9f7]"
                >
                  {view.ctaLabel}
                </a>
                {view.bookingUrl && (
                  <a
                    href={view.bookingUrl}
                    className="text-[12.5px] font-semibold uppercase tracking-[0.18em] text-[var(--s-accent)] underline decoration-1 underline-offset-[7px]"
                  >
                    {view.bookingLabel}
                  </a>
                )}
              </div>
            </div>

            <Photo
              src={view.heroImage}
              alt=""
              priority
              className="min-h-[300px] w-full md:min-h-full"
            />
          </div>
        </header>

        {/* ------------------------------ offers ----------------------------- */}
        {view.has.offers && (
          <section className="border-b border-[#1c1c1b]/10">
            <ul className="mx-auto flex max-w-6xl flex-wrap gap-x-10 gap-y-2 px-6 py-4 sm:px-12">
              {view.offers.map((o, oi) => (
                <li key={oi} className="text-[13.5px] text-[#1c1c1b]/70">
                  <span className="mr-2 inline-block h-1.5 w-1.5 translate-y-[-2px] bg-[var(--s-accent)]" />
                  <span className="font-semibold text-[#1c1c1b]">{o.title}</span>
                  {o.code && (
                    <span className="ml-2" style={{ fontFamily: FONTS.mono }}>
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
          <section id="story" className="border-b border-[#1c1c1b]/10">
            <div className="mx-auto flex max-w-6xl gap-8 px-6 py-20 sm:px-12 sm:py-28">
              <Marker label={view.aboutTitle} />
              <div className="min-w-0 flex-1">
                <h2 className="text-[clamp(1.5rem,3.2vw,2.1rem)] font-medium leading-snug">
                  {view.aboutTitle}
                </h2>
                <div className="mt-7 grid gap-x-14 gap-y-6 md:grid-cols-2">
                  <div className="space-y-6 text-[16px] leading-[2] text-[#1c1c1b]/70">
                    {view.aboutBody.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                  </div>
                  <Photo src={view.aboutImage} alt="" className="aspect-[4/3] w-full" />
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ----------------------------- highlights -------------------------- */}
        {view.has.highlights && (
          <section className="border-b border-[#1c1c1b]/10">
            <div className="mx-auto flex max-w-6xl gap-8 px-6 py-20 sm:px-12">
              <Marker label="Why" />
              <ul className="grid min-w-0 flex-1 gap-10 sm:grid-cols-3">
                {view.highlights.map((h, hi) => (
                  <li key={hi}>
                    <span className="block h-px w-8 bg-[var(--s-accent)]" />
                    <h3 className="mt-5 text-[16px] font-semibold tracking-[0.01em]">
                      {h.title}
                    </h3>
                    <p className="mt-3 text-[14.5px] leading-[1.95] text-[#1c1c1b]/55">
                      {h.body}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* ------------------------------- menu ------------------------------ */}
        {view.has.menu && (
          <section id="menu" className="border-b border-[#1c1c1b]/10">
            <div className="mx-auto flex max-w-6xl gap-8 px-6 py-20 sm:px-12 sm:py-28">
              <Marker label="Menu" />
              <div className="min-w-0 flex-1">
                <h2 className="text-[clamp(1.5rem,3.2vw,2.1rem)] font-medium">{view.menuTitle ?? 'The menu'}</h2>

                <div className="mt-10 space-y-10">
                  {view.menu.map((section, si) => (
                    <div key={si}>
                      <h3 className="border-b border-[#1c1c1b]/15 pb-2.5 text-[11px] uppercase tracking-[0.3em] text-[#1c1c1b]/45">
                        {section.name}
                      </h3>
                      <ul className="divide-y divide-[#1c1c1b]/8">
                        {section.items.map((item) => (
                          <li key={item.id} className="flex items-start gap-5 py-5">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline gap-3">
                                <h4 className="text-[16.5px] font-medium">{item.name}</h4>
                                {item.isVeg && (
                                  <span className="text-[10.5px] uppercase tracking-[0.18em] text-green-700">
                                    veg
                                  </span>
                                )}
                              </div>
                              {item.description && (
                                <p className="mt-1.5 max-w-lg text-[14px] leading-[1.9] text-[#1c1c1b]/50">
                                  {item.description}
                                </p>
                              )}
                            </div>
                            <span
                              className="shrink-0 pt-0.5 text-[14.5px] text-[#1c1c1b]/80"
                              style={{ fontFamily: FONTS.mono }}
                            >
                              {item.price}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                <a
                  href={view.menuUrl}
                  className="mt-10 inline-block text-[12.5px] font-semibold uppercase tracking-[0.18em] text-[var(--s-accent)] underline decoration-1 underline-offset-[7px]"
                >
                  All {view.dishCount} dishes
                </a>
              </div>
            </div>
          </section>
        )}

        {/* ------------------------------ gallery ---------------------------- */}
        {view.has.gallery && (
          <section id="gallery" className="border-b border-[#1c1c1b]/10">
            <h2 className="website-section-heading">{view.galleryTitle ?? 'Gallery'}</h2>
            <div className="mx-auto flex max-w-6xl gap-8 px-6 py-20 sm:px-12">
              <ul className="grid min-w-0 flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
                {view.gallery.map((src, i) => (
                  <li key={src + i}>
                    <Photo src={src} width={IMG.gallery} alt="" className="aspect-square w-full" />
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* ------------------------------- quote ----------------------------- */}
        {view.quote && (
          <section className="border-b border-[#1c1c1b]/10">
            <div className="mx-auto max-w-3xl px-6 py-20 sm:px-12">
              <blockquote className="text-[clamp(1.25rem,2.8vw,1.75rem)] font-medium leading-[1.7]">
                {view.quote.text}
              </blockquote>
              {view.quote.by && <p className="mt-6 text-[11px] uppercase tracking-[0.3em] text-[var(--s-accent)]">{view.quote.by}</p>}
            </div>
          </section>
        )}

        {/* ------------------------------- visit ----------------------------- */}
        {view.has.visit && (
          <section id="visit">
            <h2 className="website-section-heading">{view.visitTitle ?? 'Visit'}</h2>
            <div className="mx-auto flex max-w-6xl gap-8 px-6 py-20 sm:px-12 sm:py-28">
              <div className="grid min-w-0 flex-1 gap-12 md:grid-cols-[1fr_1fr]">
                <div>
                  {view.has.hours && (
                    <>
                      <h3 className="text-[11px] uppercase tracking-[0.3em] text-[#1c1c1b]/45">
                        Hours
                      </h3>
                      <ul className="mt-5 space-y-2.5" style={{ fontFamily: FONTS.mono }}>
                        {view.hoursSummary.map((h) => (
                          <li key={h.days} className="flex justify-between gap-5 text-[13.5px]">
                            <span className="text-[#1c1c1b]/45">{h.days}</span>
                            <span>{h.value}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}

                  {view.has.contact && (
                    <address className="mt-9 space-y-2 not-italic text-[15px] leading-[1.9] text-[#1c1c1b]/70">
                      {view.address && <p>{view.address}</p>}
                      {view.phoneHref && (
                        <p>
                          <a href={view.phoneHref} className="text-[#1c1c1b] hover:underline">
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
                  )}

                  {view.socials.length > 0 && (
                    <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2">
                      {view.socials.map((s) => (
                        <li key={s.key}>
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[12.5px] uppercase tracking-[0.18em] text-[#1c1c1b]/55 hover:text-[var(--s-accent)]"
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
                    className="aspect-square w-full border border-[#1c1c1b]/10"
                  />
                ) : (
                  <Photo
                    src={view.gallery[1] ?? view.heroImage}
                    alt=""
                    className="aspect-square w-full"
                  />
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-[#1c1c1b]/10 px-6 py-8 sm:px-12">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-[12.5px] text-[#1c1c1b]/45">
          <span>
            © {view.year} {view.name}
          </span>
          {view.directionsUrl && (
            <a href={view.directionsUrl} target="_blank" rel="noreferrer" className="hover:text-[#1c1c1b]">
              Directions
            </a>
          )}
        </div>
      </footer>
    </div>
  );
}
