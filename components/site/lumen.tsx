/**
 * Lumen - a rooftop at dusk.
 *
 * Signature: a deep gradient with two soft lights behind it, and frosted glass
 * cards that borrow whatever is underneath. The only template where a card has
 * a blur.
 */
import { IMG, FONTS, Photo, StructuredData, accentVars, navLinks, type TemplateProps } from './kit';

const GLASS =
  'rounded-2xl border border-white/12 bg-white/[0.045] backdrop-blur-xl';

export function LumenTemplate({ view }: TemplateProps) {
  const nav = navLinks(view);

  return (
    <div
      className="relative min-h-dvh overflow-hidden bg-[#0d1021] text-[#eef0ff]"
      style={{ ...accentVars(view, '#8b6cf0'), fontFamily: FONTS.geometric }}
    >
      <StructuredData view={view} />

      {/* The two lights. Fixed, so they do not scroll away. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -left-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-[var(--s-accent)] opacity-[0.17] blur-[120px]" />
        <div className="absolute -bottom-52 -right-32 h-[34rem] w-[34rem] rounded-full bg-cyan-400 opacity-[0.12] blur-[130px]" />
      </div>

      <nav aria-label="Main navigation" className="sticky top-0 z-20 border-b border-white/8 bg-[#0d1021]/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-5 px-6 py-4 sm:px-10">
          <a href="#top" className="flex items-center gap-3">
            {view.logoUrl && (
              <Photo src={view.logoUrl} alt="" className="h-9 w-9 rounded-full" />
            )}
            <span className="text-[17px] font-semibold tracking-[-0.01em]">{view.name}</span>
          </a>
          <ul className="hidden items-center gap-7 text-[13.5px] font-medium text-white/55 sm:flex">
            {nav.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="transition-colors hover:text-white">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <a
            href={view.menuUrl}
            className="rounded-full bg-[var(--s-accent)] px-5 py-2.5 text-[13.5px] font-semibold text-[var(--s-on-accent)] shadow-[0_8px_30px_-8px_var(--s-accent)]"
          >
            Order
          </a>
        </div>
      </nav>

      <main id="site-content" tabIndex={-1}>
        {/* ------------------------------- hero ------------------------------ */}
        <header id="top" className="mx-auto max-w-6xl px-6 pb-10 pt-20 sm:px-10 sm:pt-28">
          <div className="max-w-3xl">
            {view.eyebrow && (
              <span className={`inline-block px-4 py-1.5 text-[12px] font-semibold uppercase tracking-[0.2em] text-white/70 ${GLASS} rounded-full`}>
                {view.eyebrow}
              </span>
            )}
            <h1 className="mt-8 text-[clamp(2.4rem,6.4vw,4.8rem)] font-semibold leading-[1.04] tracking-[-0.03em]">
              {view.headline}
            </h1>
            <p className="mt-6 max-w-xl text-[17.5px] leading-relaxed text-white/60">
              {view.subline}
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <a
                href={view.menuUrl}
                className="rounded-full bg-[var(--s-accent)] px-8 py-4 text-[14.5px] font-semibold text-[var(--s-on-accent)] shadow-[0_14px_44px_-12px_var(--s-accent)] transition-transform hover:-translate-y-0.5"
              >
                {view.ctaLabel}
              </a>
              {view.bookingUrl && (
                <a
                  href={view.bookingUrl}
                  className={`rounded-full px-8 py-4 text-[14.5px] font-semibold text-white ${GLASS} rounded-full`}
                >
                  {view.bookingLabel}
                </a>
              )}
            </div>
          </div>

          <div className={`mt-14 overflow-hidden p-2 ${GLASS}`}>
            <Photo
              src={view.heroImage}
              alt=""
              priority
              className="aspect-[16/9] w-full rounded-xl"
            />
          </div>
        </header>

        {/* ------------------------------ offers ----------------------------- */}
        {view.has.offers && (
          <section className="mx-auto max-w-6xl px-6 pt-6 sm:px-10">
            <ul className="grid gap-4 sm:grid-cols-3">
              {view.offers.map((o, oi) => (
                <li key={oi} className={`p-5 ${GLASS}`}>
                  <p className="text-[16px] font-semibold text-[var(--s-accent)]">{o.title}</p>
                  {o.description && (
                    <p className="mt-1.5 text-[14px] leading-relaxed text-white/55">
                      {o.description}
                    </p>
                  )}
                  {o.code && (
                    <p className="mt-3 inline-block rounded-full border border-white/15 px-3 py-1 text-[12px] font-semibold uppercase tracking-[0.14em] text-white/75">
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
          <section className="mx-auto max-w-6xl px-6 py-16 sm:px-10">
            <ul className="grid gap-5 sm:grid-cols-3">
              {view.highlights.map((h, hi) => (
                <li key={hi} className={`p-7 ${GLASS}`}>
                  <span
                    aria-hidden
                    className="mb-5 block h-10 w-10 rounded-xl bg-gradient-to-br from-[var(--s-accent)] to-cyan-400 opacity-80"
                  />
                  <h3 className="text-[18px] font-semibold tracking-[-0.01em]">{h.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-white/55">{h.body}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ------------------------------- story ----------------------------- */}
        {view.has.about && (
          <section id="story" className="mx-auto max-w-6xl px-6 pb-16 sm:px-10">
            <div className={`overflow-hidden ${GLASS}`}>
              <div className="grid md:grid-cols-[1fr_1fr] md:items-center">
                <div className="p-8 sm:p-12">
                  <h2 className="text-[12px] font-semibold uppercase tracking-[0.26em] text-[var(--s-accent)]">
                    {view.aboutTitle}
                  </h2>
                  <div className="mt-6 space-y-5 text-[16.5px] leading-[1.8] text-white/70">
                    {view.aboutBody.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                  </div>
                </div>
                <Photo
                  src={view.aboutImage}
                  alt=""
                  className="min-h-[280px] w-full md:min-h-full"
                />
              </div>
            </div>
          </section>
        )}

        {/* ------------------------------- menu ------------------------------ */}
        {view.has.menu && (
          <section id="menu" className="mx-auto max-w-6xl px-6 pb-16 sm:px-10">
            <h2 className="text-center text-[clamp(1.9rem,4.4vw,2.9rem)] font-semibold tracking-[-0.025em]">
              {view.menuTitle ?? 'The list'}
            </h2>

            <div className="mt-12 space-y-8">
              {view.menu.map((section, si) => (
                <div key={si} className={`p-6 sm:p-8 ${GLASS}`}>
                  <h3 className="text-[12px] font-semibold uppercase tracking-[0.24em] text-[var(--s-accent)]">
                    {section.name}
                  </h3>
                  <ul className="mt-6 grid gap-x-10 gap-y-5 sm:grid-cols-2">
                    {section.items.map((item) => (
                      <li key={item.id} className="flex gap-4">
                        <Photo
                          src={item.imageUrl}
                          alt=""
                          className="h-16 w-16 shrink-0 rounded-xl"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-3">
                            <h4 className="text-[16px] font-semibold">{item.name}</h4>
                            <span className="shrink-0 text-[15px] font-semibold text-[var(--s-accent)]">
                              {item.price}
                            </span>
                          </div>
                          {item.description && (
                            <p className="mt-1 text-[14px] leading-relaxed text-white/50">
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

            <p className="mt-10 text-center">
              <a
                href={view.menuUrl}
                className="rounded-full bg-[var(--s-accent)] px-8 py-4 text-[14.5px] font-semibold text-[var(--s-on-accent)] shadow-[0_14px_44px_-12px_var(--s-accent)]"
              >
                All {view.dishCount} dishes · order now
              </a>
            </p>
          </section>
        )}

        {/* ------------------------------ gallery ---------------------------- */}
        {view.has.gallery && (
          <section id="gallery" className="mx-auto max-w-6xl px-6 pb-16 sm:px-10">
            <h2 className="website-section-heading">{view.galleryTitle ?? 'Gallery'}</h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {view.gallery.map((src, i) => (
                <li key={src + i} className={`overflow-hidden p-1.5 ${GLASS}`}>
                  <Photo src={src} width={IMG.gallery} alt="" className="aspect-square w-full rounded-xl" />
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ------------------------------- quote ----------------------------- */}
        {view.quote && (
          <section className="mx-auto max-w-3xl px-6 pb-16 sm:px-10">
            <div className={`p-9 text-center sm:p-12 ${GLASS}`}>
              <blockquote className="text-[clamp(1.3rem,3vw,1.9rem)] font-medium leading-snug tracking-[-0.015em]">
                “{view.quote.text}”
              </blockquote>
              {view.quote.by && <p className="mt-6 text-[12px] font-semibold uppercase tracking-[0.24em] text-[var(--s-accent)]">{view.quote.by}</p>}
            </div>
          </section>
        )}

        {/* ------------------------------- visit ----------------------------- */}
        {view.has.visit && (
          <section id="visit" className="mx-auto max-w-6xl px-6 pb-16 sm:px-10">
            <h2 className="website-section-heading">{view.visitTitle ?? 'Visit'}</h2>
            <div className="grid gap-5 md:grid-cols-3">
              {view.has.hours && (
                <div className={`p-7 ${GLASS}`}>
                  <h3 className="text-[12px] font-semibold uppercase tracking-[0.24em] text-[var(--s-accent)]">
                    Hours
                  </h3>
                  <ul className="mt-5 space-y-2.5">
                    {view.hoursSummary.map((h) => (
                      <li key={h.days} className="flex justify-between gap-4 text-[14.5px]">
                        <span className="text-white/50">{h.days}</span>
                        <span>{h.value}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {view.has.contact && (
                <div className={`p-7 ${GLASS}`}>
                  <h3 className="text-[12px] font-semibold uppercase tracking-[0.24em] text-[var(--s-accent)]">
                    Find us
                  </h3>
                  <address className="mt-5 space-y-2 not-italic text-[15px] leading-relaxed text-white/70">
                    {view.address && <p>{view.address}</p>}
                    {view.phoneHref && (
                      <p>
                        <a href={view.phoneHref} className="font-semibold text-white">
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
                    <ul className="mt-5 flex flex-wrap gap-2">
                      {view.socials.map((s) => (
                        <li key={s.key}>
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-full border border-white/15 px-3.5 py-1.5 text-[13px] font-medium text-white/75 hover:border-[var(--s-accent)] hover:text-white"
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
                      className="mt-5 inline-block text-[13px] font-semibold text-[var(--s-accent)]"
                    >
                      Directions →
                    </a>
                  )}
                </div>
              )}

              <div className={`overflow-hidden p-1.5 ${GLASS}`}>
                {view.has.map ? (
                  <iframe
                    src={view.mapEmbedUrl ?? ''}
                    title={`Map to ${view.name}`}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-full min-h-[240px] w-full rounded-xl"
                  />
                ) : (
                  <Photo
                    src={view.gallery[5] ?? view.heroImage}
                    alt=""
                    className="h-full min-h-[240px] w-full rounded-xl"
                  />
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-white/8 px-6 py-8 text-center text-[13px] text-white/35 sm:px-10">
        © {view.year} {view.name}
      </footer>
    </div>
  );
}
