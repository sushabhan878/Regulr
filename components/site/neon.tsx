/**
 * Neon Alley - late-night street food.
 *
 * Signature: black ground, electric lime, hard-edged offset shadows and
 * rotated stickers. Loud on purpose; the type does the shouting so the colour
 * does not have to.
 */
import { IMG, FONTS, Photo, StructuredData, accentVars, navLinks, type TemplateProps } from './kit';

/** A rotated sticker. Used sparingly - three on the page, no more. */
function Sticker({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-block border-2 border-black bg-[var(--s-accent)] px-3 py-1.5 text-[12px] font-black uppercase tracking-[0.1em] text-[var(--s-on-accent)] shadow-[3px_3px_0_0_#000] ${className}`}
    >
      {children}
    </span>
  );
}

export function NeonTemplate({ view }: TemplateProps) {
  const nav = navLinks(view);

  return (
    <div
      className="min-h-dvh bg-[#0a0a0a] text-neutral-50"
      style={{ ...accentVars(view, '#c6f24e'), fontFamily: FONTS.grotesque }}
    >
      <StructuredData view={view} />

      <nav aria-label="Main navigation" className="sticky top-0 z-20 border-b-2 border-[var(--s-accent)] bg-[#0a0a0a]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <a href="#top" className="flex items-center gap-2.5">
            {view.logoUrl && <Photo src={view.logoUrl} alt="" className="h-9 w-9" />}
            <span className="text-[17px] font-black uppercase tracking-[-0.01em]">
              {view.name}
            </span>
          </a>
          <ul className="hidden items-center gap-6 text-[13px] font-bold uppercase tracking-[0.1em] text-neutral-400 sm:flex">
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
            className="border-2 border-[var(--s-accent)] bg-[var(--s-accent)] px-4 py-2 text-[13px] font-black uppercase tracking-[0.08em] text-[var(--s-on-accent)]"
          >
            Order
          </a>
        </div>
      </nav>

      {/* A marquee strip. Static text, no animation: it has to survive being
          printed, screenshotted and read by a screen reader. */}
      {view.has.offers && (
        <div className="overflow-hidden border-b-2 border-neutral-800 bg-[var(--s-accent)]">
          <ul className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-1 px-5 py-2.5 sm:px-8">
            {view.offers.map((o, oi) => (
              <li key={oi} className="text-[13px] font-black uppercase tracking-[0.06em] text-[var(--s-on-accent)]">
                ★ {o.title}
                {o.code && <span className="ml-2 underline">{o.code}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <main id="site-content" tabIndex={-1}>
        {/* ------------------------------- hero ------------------------------ */}
        <header id="top" className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
          {view.eyebrow && <Sticker className="-rotate-2">{view.eyebrow}</Sticker>}
          <h1 className="mt-7 text-[clamp(2.6rem,10vw,7rem)] font-black uppercase leading-[0.9] tracking-[-0.035em]">
            {view.headline.split(' ').map((word, i) => (
              <span key={i} className={i % 3 === 1 ? 'text-[var(--s-accent)]' : undefined}>
                {word}{' '}
              </span>
            ))}
          </h1>
          <p className="mt-6 max-w-xl text-[17px] font-medium leading-relaxed text-neutral-400">
            {view.subline}
          </p>

          <div className="mt-9 flex flex-wrap gap-4">
            <a
              href={view.menuUrl}
              className="border-2 border-[var(--s-accent)] bg-[var(--s-accent)] px-8 py-4 text-[15px] font-black uppercase tracking-[0.06em] text-[var(--s-on-accent)] shadow-[5px_5px_0_0_#fff] transition-transform hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[3px_3px_0_0_#fff]"
            >
              {view.ctaLabel}
            </a>
            {view.bookingUrl && (
              <a
                href={view.bookingUrl}
                className="border-2 border-white px-8 py-4 text-[15px] font-black uppercase tracking-[0.06em] text-white"
              >
                {view.bookingLabel}
              </a>
            )}
          </div>

          <div className="mt-12 border-2 border-neutral-800">
            <Photo src={view.heroImage} alt="" priority className="aspect-[16/9] w-full" />
          </div>
        </header>

        {/* ----------------------------- highlights -------------------------- */}
        {view.has.highlights && (
          <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
            <ul className="grid gap-5 sm:grid-cols-3">
              {view.highlights.map((h, i) => (
                <li
                  key={i}
                  className="border-2 border-neutral-800 bg-neutral-950 p-6"
                >
                  <span
                    className="block text-[36px] font-black leading-none text-[var(--s-accent)]"
                    style={{ fontFamily: FONTS.mono }}
                  >
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <h3 className="mt-4 text-[18px] font-black uppercase tracking-[-0.01em]">
                    {h.title}
                  </h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-neutral-400">{h.body}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ------------------------------- story ----------------------------- */}
        {view.has.about && (
          <section id="story" className="border-y-2 border-neutral-800 bg-neutral-950 py-16">
            <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 md:grid-cols-[1.2fr_1fr] md:items-center">
              <div>
                <h2 className="text-[clamp(1.9rem,5vw,3rem)] font-black uppercase leading-[0.95] tracking-[-0.03em]">
                  {view.aboutTitle}
                </h2>
                <div className="mt-6 space-y-4 text-[16.5px] leading-[1.7] text-neutral-400">
                  {view.aboutBody.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              </div>
              <div className="border-2 border-[var(--s-accent)]">
                <Photo src={view.aboutImage} alt="" className="aspect-square w-full" />
              </div>
            </div>
          </section>
        )}

        {/* ------------------------------- menu ------------------------------ */}
        {view.has.menu && (
          <section id="menu" className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="text-[clamp(1.9rem,5vw,3rem)] font-black uppercase leading-none tracking-[-0.03em]">
                {view.menuTitle ?? <>The <span className="text-[var(--s-accent)]">goods</span></>}
              </h2>
              <Sticker className="rotate-2">{view.dishCount} dishes</Sticker>
            </div>

            <div className="mt-10 space-y-10">
              {view.menu.map((section, si) => (
                <div key={si}>
                  <h3 className="mb-4 inline-block bg-[var(--s-accent)] px-2.5 py-1 text-[12.5px] font-black uppercase tracking-[0.12em] text-[var(--s-on-accent)]">
                    {section.name}
                  </h3>
                  <ul className="grid gap-4 sm:grid-cols-2">
                    {section.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex gap-4 border-2 border-neutral-800 bg-neutral-950 p-4"
                      >
                        <Photo src={item.imageUrl} alt="" className="h-24 w-24 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <h4 className="text-[16.5px] font-black uppercase leading-tight tracking-[-0.01em]">
                              {item.name}
                            </h4>
                            <span
                              className="shrink-0 text-[16px] font-black text-[var(--s-accent)]"
                              style={{ fontFamily: FONTS.mono }}
                            >
                              {item.price}
                            </span>
                          </div>
                          {item.description && (
                            <p className="mt-1.5 text-[14px] leading-snug text-neutral-500">
                              {item.description}
                            </p>
                          )}
                          {item.tags.length > 0 && (
                            <ul className="mt-2.5 flex flex-wrap gap-1.5">
                              {item.tags.slice(0, 3).map((t) => (
                                <li
                                  key={t}
                                  className="border border-neutral-700 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-neutral-400"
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

            <p className="mt-10">
              <a
                href={view.menuUrl}
                className="inline-block border-2 border-white px-7 py-4 text-[14px] font-black uppercase tracking-[0.08em] shadow-[5px_5px_0_0_var(--s-accent)]"
              >
                Full menu → order now
              </a>
            </p>
          </section>
        )}

        {/* ------------------------------ gallery ---------------------------- */}
        {view.has.gallery && (
          <section id="gallery" className="grid grid-cols-2 gap-1 border-y-2 border-neutral-800 sm:grid-cols-4">
            <h2 className="website-section-heading">{view.galleryTitle ?? 'Gallery'}</h2>
            {view.gallery.map((src, i) => (
              <Photo key={src + i} src={src} width={IMG.gallery} alt="" className="aspect-square w-full" />
            ))}
          </section>
        )}

        {/* ------------------------------- quote ----------------------------- */}
        {view.quote && (
          <section className="bg-[var(--s-accent)] py-16 text-[var(--s-on-accent)]">
            <div className="mx-auto max-w-4xl px-5 sm:px-8">
              <blockquote className="text-[clamp(1.5rem,4.2vw,2.6rem)] font-black uppercase leading-[1.05] tracking-[-0.025em]">
                “{view.quote.text}”
              </blockquote>
              {view.quote.by && <p className="mt-5 text-[13px] font-black uppercase tracking-[0.18em] opacity-70">{view.quote.by}</p>}
            </div>
          </section>
        )}

        {/* ------------------------------- visit ----------------------------- */}
        {view.has.visit && (
          <section id="visit" className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
            <h2 className="website-section-heading">{view.visitTitle ?? 'Visit'}</h2>
            <div className="grid gap-8 md:grid-cols-3">
              {view.has.hours && (
                <div>
                  <h3 className="mb-4 text-[13px] font-black uppercase tracking-[0.18em] text-[var(--s-accent)]">
                    Hours
                  </h3>
                  <ul className="space-y-2" style={{ fontFamily: FONTS.mono }}>
                    {view.hoursSummary.map((h) => (
                      <li key={h.days} className="flex justify-between gap-4 text-[14px]">
                        <span className="text-neutral-500">{h.days}</span>
                        <span className="font-bold">{h.value}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {view.has.contact && (
                <div>
                  <h3 className="mb-4 text-[13px] font-black uppercase tracking-[0.18em] text-[var(--s-accent)]">
                    Find us
                  </h3>
                  <address className="space-y-2 not-italic text-[15px] leading-relaxed text-neutral-300">
                    {view.address && <p>{view.address}</p>}
                    {view.phoneHref && (
                      <p>
                        <a href={view.phoneHref} className="font-bold hover:text-[var(--s-accent)]">
                          {view.phone}
                        </a>
                      </p>
                    )}
                    {view.email && (
                      <p>
                        <a href={`mailto:${view.email}`} className="hover:text-[var(--s-accent)]">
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
                      className="mt-4 inline-block text-[13px] font-black uppercase tracking-[0.12em] text-[var(--s-accent)]"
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
                  className="aspect-[4/3] w-full border-2 border-neutral-800 grayscale"
                />
              ) : (
                view.socials.length > 0 && (
                  <div>
                    <h3 className="mb-4 text-[13px] font-black uppercase tracking-[0.18em] text-[var(--s-accent)]">
                      Follow
                    </h3>
                    <ul className="flex flex-wrap gap-2">
                      {view.socials.map((s) => (
                        <li key={s.key}>
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noreferrer"
                            className="border-2 border-neutral-700 px-3.5 py-2 text-[13px] font-bold uppercase tracking-wide hover:border-[var(--s-accent)] hover:text-[var(--s-accent)]"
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

      <footer className="border-t-2 border-neutral-800 px-5 py-8 sm:px-8">
        <p className="mx-auto max-w-6xl text-[12.5px] font-bold uppercase tracking-[0.14em] text-neutral-600">
          © {view.year} {view.name}
        </p>
      </footer>
    </div>
  );
}
