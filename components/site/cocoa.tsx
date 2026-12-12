/**
 * Cocoa & Crumb - a bakery: soft, rounded and warm.
 *
 * Signature: everything is a rounded card on a cream ground, with pastel chips
 * and shadows that sit rather than float. A geometric sans keeps it friendly
 * without tipping into childish.
 */
import { IMG, FONTS, Photo, StructuredData, accentVars, navLinks, type TemplateProps } from './kit';

const CHIPS = ['bg-rose-100 text-rose-800', 'bg-amber-100 text-amber-800', 'bg-teal-100 text-teal-800'];

export function CocoaTemplate({ view }: TemplateProps) {
  const nav = navLinks(view);

  return (
    <div
      className="min-h-dvh bg-[#fff9f4] text-[#4a3328]"
      style={{ ...accentVars(view, '#d98a6a'), fontFamily: FONTS.geometric }}
    >
      <StructuredData view={view} />

      <nav aria-label="Main navigation" className="sticky top-0 z-20 px-4 pt-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 rounded-full border border-[#4a3328]/8 bg-white/85 px-5 py-3 shadow-[0_6px_24px_-12px_rgba(74,51,40,0.35)] backdrop-blur">
          <a href="#top" className="flex items-center gap-2.5">
            {view.logoUrl && (
              <Photo src={view.logoUrl} alt="" className="h-9 w-9 rounded-full" />
            )}
            <span className="text-[17px] font-bold tracking-tight">{view.name}</span>
          </a>
          <ul className="hidden items-center gap-6 text-[14px] font-semibold text-[#4a3328]/65 sm:flex">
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
            className="rounded-full bg-[var(--s-accent)] px-5 py-2.5 text-[13.5px] font-bold text-[var(--s-on-accent)] shadow-[0_4px_14px_-4px_var(--s-accent)]"
          >
            Order
          </a>
        </div>
      </nav>

      <main id="site-content" tabIndex={-1}>
        {/* ------------------------------- hero ------------------------------ */}
        <header id="top" className="mx-auto max-w-6xl px-4 pb-6 pt-10 sm:px-6 sm:pt-16">
          <div className="overflow-hidden rounded-[2.5rem] bg-white shadow-[0_24px_60px_-30px_rgba(74,51,40,0.4)]">
            <div className="grid md:grid-cols-[1.05fr_1fr]">
              <div className="flex flex-col justify-center p-8 sm:p-12">
                {view.eyebrow && (
                  <span className="w-fit rounded-full bg-[var(--s-accent)]/14 px-3.5 py-1.5 text-[12px] font-bold uppercase tracking-[0.16em] text-[var(--s-accent)]">
                    {view.eyebrow}
                  </span>
                )}
                <h1 className="mt-6 text-[clamp(2.1rem,5vw,3.6rem)] font-bold leading-[1.08] tracking-[-0.025em]">
                  {view.headline}
                </h1>
                <p className="mt-5 max-w-md text-[16.5px] leading-relaxed text-[#4a3328]/65">
                  {view.subline}
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <a
                    href={view.menuUrl}
                    className="rounded-full bg-[#4a3328] px-7 py-3.5 text-[14px] font-bold text-white transition-transform hover:-translate-y-0.5"
                  >
                    {view.ctaLabel}
                  </a>
                  {view.bookingUrl && (
                    <a
                      href={view.bookingUrl}
                      className="rounded-full border-2 border-[#4a3328]/15 px-7 py-3.5 text-[14px] font-bold"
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
                className="min-h-[260px] w-full md:min-h-full"
              />
            </div>
          </div>
        </header>

        {/* ------------------------------ offers ----------------------------- */}
        {view.has.offers && (
          <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
            <ul className="grid gap-4 sm:grid-cols-3">
              {view.offers.map((o, i) => (
                <li
                  key={i}
                  className={`rounded-3xl p-5 ${CHIPS[i % CHIPS.length]}`}
                >
                  <p className="text-[16px] font-bold">{o.title}</p>
                  {o.description && (
                    <p className="mt-1.5 text-[14px] leading-relaxed opacity-80">
                      {o.description}
                    </p>
                  )}
                  {o.code && (
                    <p className="mt-3 inline-block rounded-full bg-white/70 px-3 py-1 text-[12.5px] font-bold uppercase tracking-[0.12em]">
                      {o.code}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ----------------------------- highlights -------------------------- */}
        {view.has.highlights && (
          <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <ul className="grid gap-5 sm:grid-cols-3">
              {view.highlights.map((h, i) => (
                <li
                  key={i}
                  className="rounded-3xl border border-[#4a3328]/8 bg-white p-7 shadow-[0_10px_30px_-20px_rgba(74,51,40,0.45)]"
                >
                  <span
                    aria-hidden
                    className={`mb-5 flex h-11 w-11 items-center justify-center rounded-2xl text-[17px] font-bold ${CHIPS[i % CHIPS.length]}`}
                  >
                    {i + 1}
                  </span>
                  <h3 className="text-[18px] font-bold tracking-tight">{h.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#4a3328]/65">{h.body}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ------------------------------- story ----------------------------- */}
        {view.has.about && (
          <section id="story" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
            <div className="overflow-hidden rounded-[2.5rem] bg-[#f6e7dc]">
              <div className="grid md:grid-cols-[1fr_1.05fr] md:items-center">
                <Photo src={view.aboutImage} alt="" className="min-h-[260px] w-full md:min-h-full" />
                <div className="p-8 sm:p-12">
                  <h2 className="text-[clamp(1.7rem,3.8vw,2.5rem)] font-bold tracking-tight">
                    {view.aboutTitle}
                  </h2>
                  <div className="mt-5 space-y-4 text-[16.5px] leading-[1.75] text-[#4a3328]/75">
                    {view.aboutBody.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ------------------------------- menu ------------------------------ */}
        {view.has.menu && (
          <section id="menu" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
            <h2 className="text-center text-[clamp(1.7rem,3.8vw,2.5rem)] font-bold tracking-tight">
              {view.menuTitle ?? 'Today on the counter'}
            </h2>

            <div className="mt-10 space-y-10">
              {view.menu.map((section, si) => (
                <div key={si}>
                  <h3 className="mb-4 text-center text-[13px] font-bold uppercase tracking-[0.2em] text-[var(--s-accent)]">
                    {section.name}
                  </h3>
                  <ul className="grid auto-rows-fr gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {section.items.map((item) => (
                      <li
                        key={item.id}
                        className="overflow-hidden rounded-3xl border border-[#4a3328]/8 bg-white shadow-[0_10px_30px_-22px_rgba(74,51,40,0.5)]"
                      >
                        <Photo src={item.imageUrl} alt="" className="aspect-[4/3] w-full" />
                        <div className="p-4">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="text-[15.5px] font-bold leading-snug">{item.name}</h4>
                            <span className="shrink-0 text-[15px] font-bold text-[var(--s-accent)]">
                              {item.price}
                            </span>
                          </div>
                          {item.description && (
                            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#4a3328]/60">
                              {item.description}
                            </p>
                          )}
                          {item.tags.length > 0 && (
                            <ul className="mt-3 flex flex-wrap gap-1.5">
                              {item.tags.slice(0, 3).map((t) => (
                                <li
                                  key={t}
                                  className="rounded-full bg-[#4a3328]/6 px-2.5 py-1 text-[11.5px] font-semibold uppercase tracking-wide text-[#4a3328]/60"
                                >
                                  {t}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <p className="mt-10 text-center">
              <a
                href={view.menuUrl}
                className="rounded-full bg-[var(--s-accent)] px-8 py-4 text-[14.5px] font-bold text-[var(--s-on-accent)] shadow-[0_8px_24px_-8px_var(--s-accent)]"
              >
                See all {view.dishCount} and order
              </a>
            </p>
          </section>
        )}

        {/* ------------------------------ gallery ---------------------------- */}
        {view.has.gallery && (
          <section id="gallery" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
            <h2 className="website-section-heading">{view.galleryTitle ?? 'Gallery'}</h2>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {view.gallery.map((src, i) => (
                <li key={src + i} className="overflow-hidden rounded-3xl">
                  <Photo src={src} width={IMG.gallery} alt="" className="aspect-square w-full" />
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ------------------------------- quote ----------------------------- */}
        {view.quote && (
          <section className="mx-auto max-w-3xl px-4 pb-16 sm:px-6">
            <div className="rounded-[2.5rem] bg-white p-9 text-center shadow-[0_18px_50px_-30px_rgba(74,51,40,0.5)] sm:p-12">
              <blockquote className="text-[clamp(1.25rem,2.8vw,1.7rem)] font-semibold leading-snug tracking-tight">
                “{view.quote.text}”
              </blockquote>
              {view.quote.by && <p className="mt-5 text-[13px] font-bold uppercase tracking-[0.2em] text-[var(--s-accent)]">{view.quote.by}</p>}
            </div>
          </section>
        )}

        {/* ------------------------------- visit ----------------------------- */}
        {view.has.visit && (
          <section id="visit" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
            <h2 className="website-section-heading">{view.visitTitle ?? 'Visit'}</h2>
            <div className="grid gap-5 md:grid-cols-3">
              {view.has.hours && (
                <div className="rounded-3xl border border-[#4a3328]/8 bg-white p-7">
                  <h3 className="text-[13px] font-bold uppercase tracking-[0.2em] text-[var(--s-accent)]">
                    Open
                  </h3>
                  <ul className="mt-4 space-y-2">
                    {view.hoursSummary.map((h) => (
                      <li key={h.days} className="flex justify-between gap-4 text-[14.5px]">
                        <span className="font-semibold">{h.days}</span>
                        <span className="text-[#4a3328]/60">{h.value}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {view.has.contact && (
                <div className="rounded-3xl border border-[#4a3328]/8 bg-white p-7">
                  <h3 className="text-[13px] font-bold uppercase tracking-[0.2em] text-[var(--s-accent)]">
                    Say hello
                  </h3>
                  <address className="mt-4 space-y-2 not-italic text-[15px] leading-relaxed text-[#4a3328]/75">
                    {view.address && <p>{view.address}</p>}
                    {view.phoneHref && (
                      <p>
                        <a href={view.phoneHref} className="font-semibold text-[#4a3328]">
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
                    <ul className="mt-4 flex flex-wrap gap-2">
                      {view.socials.map((s) => (
                        <li key={s.key}>
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-full bg-[#4a3328]/6 px-3.5 py-1.5 text-[13px] font-semibold"
                          >
                            {s.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <div className="overflow-hidden rounded-3xl border border-[#4a3328]/8 bg-white">
                {view.has.map ? (
                  <iframe
                    src={view.mapEmbedUrl ?? ''}
                    title={`Map to ${view.name}`}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-full min-h-[240px] w-full"
                  />
                ) : (
                  <Photo
                    src={view.gallery[3] ?? view.heroImage}
                    alt=""
                    className="h-full min-h-[240px] w-full"
                  />
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="px-4 pb-10 text-center text-[13.5px] text-[#4a3328]/50 sm:px-6">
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
