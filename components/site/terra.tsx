/**
 * Terra - farm to table: olive, sand and newsprint.
 *
 * Signature: an editorial two-column with a narrow fact column down the side,
 * small caps headings and a serif body. The quietest of the ten.
 */
import { IMG, FONTS, Photo, StructuredData, accentVars, navLinks, type TemplateProps } from './kit';

const Heading = ({ children }: { children: React.ReactNode }) => (
  <h2
    className="text-[clamp(1.6rem,3.4vw,2.3rem)] font-normal leading-tight"
    style={{ fontFamily: FONTS.serif }}
  >
    {children}
  </h2>
);

export function TerraTemplate({ view }: TemplateProps) {
  const nav = navLinks(view);

  /** The sidebar facts. Real data only - no invented provenance. */
  const facts = [
    view.dishCount > 0 && { k: 'On the menu', v: `${view.dishCount} dishes` },
    view.vegCount > 0 && { k: 'Vegetarian', v: `${view.vegCount} of them` },
    view.hoursSummary[0] && {
      k: 'Open',
      v: `${view.hoursSummary[0].days} · ${view.hoursSummary[0].value}`,
    },
    view.phone && { k: 'Telephone', v: view.phone },
  ].filter((f): f is { k: string; v: string } => Boolean(f));

  return (
    <div
      className="min-h-dvh bg-[#f6f4ee] text-[#2e3326]"
      style={{ ...accentVars(view, '#7a8450'), fontFamily: FONTS.sans }}
    >
      <StructuredData view={view} />

      <nav aria-label="Main navigation" className="border-b border-[#2e3326]/12">
        <div className="mx-auto flex max-w-5xl items-baseline justify-between gap-5 px-6 py-6 sm:px-8">
          <a
            href="#top"
            className="text-[21px] font-normal tracking-[0.01em]"
            style={{ fontFamily: FONTS.serif }}
          >
            {view.logoUrl && <Photo src={view.logoUrl} alt="" width={IMG.logo} className="mr-2 inline-block h-8 w-8 rounded-full" />}
            {view.name}
          </a>
          <ul className="hidden items-baseline gap-7 text-[12px] font-medium uppercase tracking-[0.18em] text-[#2e3326]/55 sm:flex">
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
            className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--s-accent)] underline decoration-1 underline-offset-[6px]"
          >
            Order
          </a>
        </div>
      </nav>

      <main id="site-content" tabIndex={-1}>
        {/* ------------------------------- hero ------------------------------ */}
        <header id="top" className="mx-auto max-w-5xl px-6 py-16 sm:px-8">
          <div className="grid gap-10 md:grid-cols-[1fr_15rem]">
            <div>
              {view.eyebrow && <p className="website-eyebrow">{view.eyebrow}</p>}
              <h1
                className="mt-6 text-[clamp(2.2rem,5.4vw,3.8rem)] font-normal leading-[1.1] tracking-[-0.012em]"
                style={{ fontFamily: FONTS.serif }}
              >
                {view.headline}
              </h1>
              <p className="mt-6 max-w-xl text-[17px] leading-[1.8] text-[#2e3326]/70">
                {view.subline}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-5">
                <a
                  href={view.menuUrl}
                  className="bg-[#2e3326] px-7 py-3.5 text-[13px] font-semibold uppercase tracking-[0.14em] text-[#f6f4ee]"
                >
                  {view.ctaLabel}
                </a>
                {view.bookingUrl && (
                  <a
                    href={view.bookingUrl}
                    className="text-[13px] font-semibold uppercase tracking-[0.14em] underline decoration-1 underline-offset-[6px]"
                  >
                    {view.bookingLabel}
                  </a>
                )}
              </div>
            </div>

            {/* The fact column. */}
            {facts.length > 0 && (
              <aside className="md:border-l md:border-[#2e3326]/12 md:pl-6">
                <dl className="space-y-4">
                  {facts.map((f) => (
                    <div key={f.k}>
                      <dt className="text-[10.5px] font-semibold uppercase tracking-[0.24em] text-[#2e3326]/45">
                        {f.k}
                      </dt>
                      <dd className="mt-1 text-[14.5px] leading-snug">{f.v}</dd>
                    </div>
                  ))}
                </dl>
              </aside>
            )}
          </div>

          <Photo src={view.heroImage} alt="" priority className="mt-12 aspect-[21/9] w-full" />
        </header>

        {/* ------------------------------ offers ----------------------------- */}
        {view.has.offers && (
          <section className="border-y border-[#2e3326]/12">
            <ul className="mx-auto max-w-5xl divide-y divide-[#2e3326]/10 px-6 sm:divide-y-0 sm:px-8">
              {view.offers.map((o, oi) => (
                <li key={oi} className="flex flex-wrap items-baseline gap-x-4 py-3.5 text-[14.5px]">
                  <span className="font-semibold">{o.title}</span>
                  {o.description && (
                    <span className="text-[#2e3326]/60">{o.description}</span>
                  )}
                  {o.code && (
                    <span className="ml-auto text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--s-accent)]">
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
          <section id="story" className="mx-auto max-w-5xl px-6 py-20 sm:px-8">
            <div className="grid gap-10 md:grid-cols-[13rem_1fr]">
              <div>
                <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.26em] text-[var(--s-accent)]">
                  {view.aboutTitle}
                </h2>
              </div>
              <div>
                <div
                  className="space-y-6 text-[18.5px] leading-[1.85] text-[#2e3326]/85 first-letter:float-left first-letter:mr-2.5 first-letter:text-[3.4rem] first-letter:font-normal first-letter:leading-[0.84] first-letter:text-[var(--s-accent)]"
                  style={{ fontFamily: FONTS.serif }}
                >
                  {view.aboutBody.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
                {view.aboutImage && (
                  <Photo src={view.aboutImage} alt="" className="mt-10 aspect-[16/9] w-full" />
                )}
              </div>
            </div>
          </section>
        )}

        {/* ----------------------------- highlights -------------------------- */}
        {view.has.highlights && (
          <section className="border-y border-[#2e3326]/12 bg-[#edeae0]">
            <ul className="mx-auto grid max-w-5xl gap-10 px-6 py-16 sm:grid-cols-3 sm:px-8">
              {view.highlights.map((h, hi) => (
                <li key={hi}>
                  <h3
                    className="text-[19px] font-normal"
                    style={{ fontFamily: FONTS.serif }}
                  >
                    {h.title}
                  </h3>
                  <p className="mt-2.5 text-[15px] leading-[1.8] text-[#2e3326]/65">{h.body}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ------------------------------- menu ------------------------------ */}
        {view.has.menu && (
          <section id="menu" className="mx-auto max-w-5xl px-6 py-20 sm:px-8">
            <div className="grid gap-10 md:grid-cols-[13rem_1fr]">
              <div>
                <Heading>{view.menuTitle ?? 'The menu'}</Heading>
                <p className="mt-3 text-[14.5px] leading-relaxed text-[#2e3326]/55">
                  A few of today’s dishes. The full list is on the ordering page.
                </p>
              </div>

              <div className="space-y-10">
                {view.menu.map((section, si) => (
                  <div key={si}>
                    <h3 className="border-b border-[#2e3326]/20 pb-2 text-[10.5px] font-semibold uppercase tracking-[0.26em] text-[var(--s-accent)]">
                      {section.name}
                    </h3>
                    <ul className="divide-y divide-[#2e3326]/10">
                      {section.items.map((item) => (
                        <li key={item.id} className="flex items-baseline gap-4 py-4">
                          <div className="min-w-0 flex-1">
                            <h4
                              className="text-[17.5px] font-normal"
                              style={{ fontFamily: FONTS.serif }}
                            >
                              {item.name}
                              {item.isVeg && (
                                <span className="ml-2 align-middle text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[var(--s-accent)]">
                                  veg
                                </span>
                              )}
                            </h4>
                            {item.description && (
                              <p className="mt-1 text-[14.5px] leading-relaxed text-[#2e3326]/55">
                                {item.description}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 text-[14.5px] tabular-nums">{item.price}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}

                <a
                  href={view.menuUrl}
                  className="inline-block text-[12.5px] font-semibold uppercase tracking-[0.18em] text-[var(--s-accent)] underline decoration-1 underline-offset-[6px]"
                >
                  All {view.dishCount} dishes
                </a>
              </div>
            </div>
          </section>
        )}

        {/* ------------------------------ gallery ---------------------------- */}
        {view.has.gallery && (
          <section id="gallery" className="mx-auto max-w-5xl px-6 pb-20 sm:px-8">
            <h2 className="website-section-heading">{view.galleryTitle ?? 'Gallery'}</h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {view.gallery.map((src, i) => (
                <li key={src + i}>
                  <Photo src={src} width={IMG.gallery} alt="" className="aspect-[4/5] w-full" />
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ------------------------------- quote ----------------------------- */}
        {view.quote && (
          <section className="border-y border-[#2e3326]/12">
            <div className="mx-auto max-w-5xl px-6 py-16 sm:px-8">
              <div className="grid gap-10 md:grid-cols-[13rem_1fr]">
                {view.quote.by && <p className="text-[10.5px] font-semibold uppercase tracking-[0.26em] text-[var(--s-accent)]">{view.quote.by}</p>}
                <blockquote
                  className="text-[clamp(1.3rem,3vw,1.9rem)] font-normal italic leading-[1.55]"
                  style={{ fontFamily: FONTS.serif }}
                >
                  “{view.quote.text}”
                </blockquote>
              </div>
            </div>
          </section>
        )}

        {/* ------------------------------- visit ----------------------------- */}
        {view.has.visit && (
          <section id="visit" className="mx-auto max-w-5xl px-6 py-20 sm:px-8">
            <div className="grid gap-10 md:grid-cols-[13rem_1fr]">
              <Heading>{view.visitTitle ?? 'Visit'}</Heading>
              <div className="grid gap-10 sm:grid-cols-2">
                <div>
                  {view.has.hours && (
                    <ul className="divide-y divide-[#2e3326]/10 border-y border-[#2e3326]/10">
                      {view.hoursSummary.map((h) => (
                        <li key={h.days} className="flex justify-between gap-4 py-2.5 text-[14.5px]">
                          <span className="text-[#2e3326]/55">{h.days}</span>
                          <span>{h.value}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {view.has.contact && (
                    <address className="mt-7 space-y-2 not-italic text-[15px] leading-[1.8] text-[#2e3326]/75">
                      {view.address && <p>{view.address}</p>}
                      {view.phoneHref && (
                        <p>
                          <a href={view.phoneHref} className="font-semibold text-[#2e3326]">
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
                      {view.directionsUrl && (
                        <p>
                          <a
                            href={view.directionsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[12.5px] font-semibold uppercase tracking-[0.18em] text-[var(--s-accent)]"
                          >
                            Directions →
                          </a>
                        </p>
                      )}
                    </address>
                  )}
                  {view.socials.length > 0 && (
                    <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-1.5">
                      {view.socials.map((s) => (
                        <li key={s.key}>
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#2e3326]/55 hover:text-[var(--s-accent)]"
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
                    className="aspect-square w-full border border-[#2e3326]/12"
                  />
                ) : (
                  <Photo
                    src={view.gallery[3] ?? view.heroImage}
                    alt=""
                    className="aspect-square w-full"
                  />
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-[#2e3326]/12 px-6 py-8 sm:px-8">
        <p className="mx-auto max-w-5xl text-[12.5px] uppercase tracking-[0.18em] text-[#2e3326]/45">
          © {view.year} {view.name}
        </p>
      </footer>
    </div>
  );
}
