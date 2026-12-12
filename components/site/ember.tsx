/**
 * Ember & Oak - smoke, char and amber.
 *
 * Signature: a full-bleed photograph behind a heavy serif, and a price list
 * set with dotted leaders the way a grill house chalks one up.
 */
import { IMG, FONTS, Photo, StructuredData, accentVars, navLinks, type TemplateProps } from './kit';

export function EmberTemplate({ view }: TemplateProps) {
  const nav = navLinks(view);

  return (
    <div
      className="min-h-dvh bg-stone-950 text-stone-200"
      style={{ ...accentVars(view, '#e07a3f'), fontFamily: FONTS.sans }}
    >
      <StructuredData view={view} />

      <main id="site-content" tabIndex={-1}>
        {/* ------------------------------- hero ------------------------------ */}
        <header className="relative isolate flex min-h-[86vh] flex-col">
          <Photo
            src={view.heroImage}
            alt=""
            priority
            className="absolute inset-0 -z-10 h-full w-full"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-b from-stone-950/80 via-stone-950/55 to-stone-950" />

          <nav aria-label="Main navigation" className="flex items-center justify-between gap-4 px-6 py-6 sm:px-10">
            <span className="flex items-center gap-3">
              {view.logoUrl && (
                <Photo src={view.logoUrl} alt="" className="h-9 w-9 rounded-full" />
              )}
              <span
                className="text-[15px] font-bold uppercase tracking-[0.22em]"
                style={{ fontFamily: FONTS.serif }}
              >
                {view.name}
              </span>
            </span>
            <ul className="hidden items-center gap-7 text-[13px] uppercase tracking-[0.16em] text-stone-400 sm:flex">
              {nav.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className="transition-colors hover:text-stone-100">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
            <a
              href={view.menuUrl}
              className="rounded-sm border border-[var(--s-accent)] px-4 py-2 text-[12px] font-bold uppercase tracking-[0.16em] text-[var(--s-accent)] transition-colors hover:bg-[var(--s-accent)] hover:text-stone-950"
            >
              Order
            </a>
          </nav>

          <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 pb-20 pt-10 sm:px-10">
            <span className="mb-6 block h-px w-24 bg-[var(--s-accent)]" />
            {view.eyebrow && <p className="website-eyebrow">{view.eyebrow}</p>}
            <h1
              className="max-w-3xl text-[clamp(2.6rem,7vw,5.2rem)] font-bold leading-[0.98] tracking-[-0.02em] text-stone-50"
              style={{ fontFamily: FONTS.serif }}
            >
              {view.headline}
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-stone-300">
              {view.subline}
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <a
                href={view.menuUrl}
                className="bg-[var(--s-accent)] px-7 py-4 text-[13px] font-bold uppercase tracking-[0.18em] text-[var(--s-on-accent)] transition-transform hover:-translate-y-0.5"
              >
                {view.ctaLabel}
              </a>
              {view.bookingUrl && (
                <a
                  href={view.bookingUrl}
                  className="border border-stone-600 px-7 py-4 text-[13px] font-bold uppercase tracking-[0.18em] text-stone-200 transition-colors hover:border-stone-300"
                >
                  {view.bookingLabel}
                </a>
              )}
            </div>
          </div>
        </header>

        {/* ------------------------------ offers ----------------------------- */}
        {view.has.offers && (
          <div className="border-y border-stone-800 bg-stone-900">
            <ul className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-10 gap-y-2 px-6 py-4 sm:px-10">
              {view.offers.map((o, oi) => (
                <li key={oi} className="text-[14px] text-stone-300">
                  <span className="font-semibold text-[var(--s-accent)]">{o.title}</span>
                  {o.code && (
                    <span className="ml-2 font-mono text-[12px] uppercase tracking-wider text-stone-500">
                      {o.code}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* ------------------------------- story ----------------------------- */}
        {view.has.about && (
          <section id="story" className="mx-auto max-w-5xl px-6 py-24 sm:px-10">
            <div className="grid gap-12 md:grid-cols-[1fr_1.1fr] md:items-center">
              <Photo
                src={view.aboutImage}
                alt=""
                className="aspect-[4/5] w-full rounded-sm"
              />
              <div>
                <h2 className="mb-4 text-[12px] font-bold uppercase tracking-[0.3em] text-[var(--s-accent)]">
                  {view.aboutTitle}
                </h2>
                <div
                  className="space-y-5 text-[18px] leading-[1.7] text-stone-300"
                  style={{ fontFamily: FONTS.serif }}
                >
                  {view.aboutBody.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ----------------------------- highlights -------------------------- */}
        {view.has.highlights && (
          <section className="border-t border-stone-800">
            <ul className="mx-auto grid max-w-5xl gap-px bg-stone-800 px-6 sm:grid-cols-3 sm:px-10">
              {view.highlights.map((h, i) => (
                <li key={i} className="bg-stone-950 p-8">
                  <span
                    className="block text-[13px] font-bold text-[var(--s-accent)]"
                    style={{ fontFamily: FONTS.mono }}
                  >
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <h3 className="mt-3 text-[19px] font-semibold text-stone-100">
                    {h.title}
                  </h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-stone-400">
                    {h.body}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ------------------------------- menu ------------------------------ */}
        {view.has.menu && (
          <section id="menu" className="bg-stone-900 py-24">
            <div className="mx-auto max-w-3xl px-6 sm:px-10">
              <h2
                className="text-center text-[clamp(1.9rem,4vw,2.8rem)] font-bold text-stone-50"
                style={{ fontFamily: FONTS.serif }}
              >
                {view.menuTitle ?? 'From the kitchen'}
              </h2>
              <span className="mx-auto mt-5 block h-px w-16 bg-[var(--s-accent)]" />

              <div className="mt-14 space-y-12">
                {view.menu.map((section, si) => (
                  <div key={si}>
                    <h3 className="mb-6 text-[12px] font-bold uppercase tracking-[0.28em] text-stone-500">
                      {section.name}
                    </h3>
                    <ul className="space-y-5">
                      {section.items.map((item) => (
                        <li key={item.id}>
                          {/* Dotted leaders: the flex-1 border is the dots. */}
                          <div className="flex items-baseline gap-3">
                            <span className="text-[17px] font-medium text-stone-100">
                              {item.name}
                            </span>
                            {item.isVeg && (
                              <span
                                title="Vegetarian"
                                className="h-2 w-2 shrink-0 rounded-full bg-green-500"
                              />
                            )}
                            <span className="flex-1 border-b border-dotted border-stone-700" />
                            <span
                              className="text-[16px] text-[var(--s-accent)]"
                              style={{ fontFamily: FONTS.mono }}
                            >
                              {item.price}
                            </span>
                          </div>
                          {item.description && (
                            <p className="mt-1 max-w-lg text-[14.5px] leading-relaxed text-stone-500">
                              {item.description}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <p className="mt-14 text-center">
                <a
                  href={view.menuUrl}
                  className="text-[13px] font-bold uppercase tracking-[0.18em] text-[var(--s-accent)] underline decoration-1 underline-offset-[6px]"
                >
                  The full menu, and order from your table
                </a>
              </p>
            </div>
          </section>
        )}

        {/* ------------------------------ gallery ---------------------------- */}
        {view.has.gallery && (
          <section id="gallery" className="grid grid-cols-2 gap-px bg-stone-800 sm:grid-cols-4">
            <h2 className="website-section-heading">{view.galleryTitle ?? 'Gallery'}</h2>
            {view.gallery.map((src, i) => (
              <Photo key={src + i} src={src} width={IMG.gallery} alt="" className="aspect-square w-full" />
            ))}
          </section>
        )}

        {/* ------------------------------- quote ----------------------------- */}
        {view.quote && (
          <section className="mx-auto max-w-3xl px-6 py-24 text-center sm:px-10">
            <blockquote
              className="text-[clamp(1.4rem,3.2vw,2rem)] leading-snug text-stone-200"
              style={{ fontFamily: FONTS.serif }}
            >
              “{view.quote.text}”
            </blockquote>
            {view.quote.by && <p className="mt-6 text-[12px] font-bold uppercase tracking-[0.24em] text-stone-500">{view.quote.by}</p>}
          </section>
        )}

        {/* ------------------------------- visit ----------------------------- */}
        {view.has.visit && (
          <section id="visit" className="border-t border-stone-800 bg-stone-900 py-20">
            <h2 className="website-section-heading">{view.visitTitle ?? 'Visit'}</h2>
            <div className="mx-auto grid max-w-5xl gap-12 px-6 sm:px-10 md:grid-cols-3">
              {view.has.hours && (
                <div>
                  <h3 className="mb-5 text-[12px] font-bold uppercase tracking-[0.28em] text-[var(--s-accent)]">
                    Hours
                  </h3>
                  <ul className="space-y-2" style={{ fontFamily: FONTS.mono }}>
                    {view.hoursSummary.map((h) => (
                      <li key={h.days} className="flex justify-between gap-4 text-[14px]">
                        <span className="text-stone-400">{h.days}</span>
                        <span className="text-stone-200">{h.value}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {view.has.contact && (
                <div>
                  <h3 className="mb-5 text-[12px] font-bold uppercase tracking-[0.28em] text-[var(--s-accent)]">
                    Find us
                  </h3>
                  <address className="space-y-2 not-italic text-[15px] leading-relaxed text-stone-300">
                    {view.address && <p>{view.address}</p>}
                    {view.phoneHref && (
                      <p>
                        <a href={view.phoneHref} className="hover:text-stone-100">
                          {view.phone}
                        </a>
                      </p>
                    )}
                    {view.email && (
                      <p>
                        <a href={`mailto:${view.email}`} className="hover:text-stone-100">
                          {view.email}
                        </a>
                      </p>
                    )}
                  </address>
                  {view.directionsUrl && (
                    <a
                      href={view.directionsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-4 inline-block text-[13px] font-semibold uppercase tracking-[0.14em] text-[var(--s-accent)]"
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
                  className="aspect-[4/3] w-full rounded-sm border border-stone-800 grayscale"
                />
              ) : (
                view.socials.length > 0 && (
                  <div>
                    <h3 className="mb-5 text-[12px] font-bold uppercase tracking-[0.28em] text-[var(--s-accent)]">
                      Follow
                    </h3>
                    <ul className="space-y-2 text-[15px]">
                      {view.socials.map((s) => (
                        <li key={s.key}>
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-stone-300 hover:text-stone-100"
                          >
                            {s.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              )}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-stone-800 px-6 py-8 text-center text-[13px] text-stone-600 sm:px-10">
        © {view.year} {view.name}
      </footer>
    </div>
  );
}
