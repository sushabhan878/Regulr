/**
 * Noir - near black, hairlines and a great deal of nothing.
 *
 * Signature: a type-only hero, a high-contrast Didone, letter-spaced capitals
 * and no photograph until you have scrolled past the name. The restraint is
 * the design; resist adding a card to this one.
 */
import { IMG, FONTS, Photo, StructuredData, accentVars, navLinks, type TemplateProps } from './kit';

export function NoirTemplate({ view }: TemplateProps) {
  const nav = navLinks(view);

  return (
    <div
      className="min-h-dvh bg-[#0c0c0d] text-[#ece9e4]"
      style={{ ...accentVars(view, '#bfa06a'), fontFamily: FONTS.sans }}
    >
      <StructuredData view={view} />

      <nav aria-label="Main navigation" className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-7 sm:px-12">
        <ul className="hidden items-center gap-9 text-[11px] uppercase tracking-[0.3em] text-white/45 sm:flex">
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
          className="ml-auto text-[11px] uppercase tracking-[0.3em] text-[var(--s-accent)] transition-opacity hover:opacity-70"
        >
          Order
        </a>
      </nav>

      <main id="site-content" tabIndex={-1}>
        {/* ------------------------------- hero ------------------------------ */}
        <header className="mx-auto flex min-h-[62vh] max-w-4xl flex-col items-center justify-center px-6 text-center sm:px-12">
          {view.logoUrl && (
            <Photo src={view.logoUrl} alt="" priority className="mb-10 h-14 w-14 rounded-full" />
          )}
          {view.eyebrow && <p className="website-eyebrow">{view.eyebrow}</p>}
          <h1
            className="text-[clamp(2.2rem,6.5vw,5rem)] font-normal uppercase leading-[1.06] tracking-[0.1em] text-white"
            style={{ fontFamily: FONTS.display }}
          >
            {view.headline}
          </h1>
          <span className="mt-10 block h-px w-px bg-[var(--s-accent)] shadow-[0_0_0_0.5px_var(--s-accent)]" />
          <p className="mt-10 max-w-md text-[14.5px] leading-[2] tracking-wide text-white/55">
            {view.subline}
          </p>
          <div className="mt-12 flex flex-wrap items-center justify-center gap-8">
            <a
              href={view.menuUrl}
              className="border-b border-[var(--s-accent)] pb-1.5 text-[11.5px] uppercase tracking-[0.3em] text-[var(--s-accent)]"
            >
              {view.ctaLabel}
            </a>
            {view.bookingUrl && (
              <a
                href={view.bookingUrl}
                className="border-b border-white/25 pb-1.5 text-[11.5px] uppercase tracking-[0.3em] text-white/70"
              >
                {view.bookingLabel}
              </a>
            )}
          </div>
        </header>

        {/* A single wide band of photograph, well below the fold. */}
        <Photo src={view.heroImage} alt="" className="h-[44vh] w-full" />

        {view.has.offers && (
          <aside aria-label="Current offers" className="mx-auto max-w-4xl border-b border-white/10 px-6 py-6">
            <ul className="flex flex-wrap justify-center gap-x-8 gap-y-3">
              {view.offers.map((offer, index) => (
                <li key={index} className="text-sm text-white/80">
                  {offer.title} {offer.code && <span className="ml-2 font-mono text-[var(--s-accent)]">{offer.code}</span>}
                </li>
              ))}
            </ul>
          </aside>
        )}

        {/* ------------------------------- story ----------------------------- */}
        {view.has.about && (
          <section id="story" className="mx-auto max-w-5xl px-6 py-28 sm:px-12">
            <div className="grid gap-x-16 gap-y-8 md:grid-cols-[auto_1fr]">
              <h2 className="text-[11px] uppercase tracking-[0.32em] text-[var(--s-accent)] md:w-40">
                {view.aboutTitle}
              </h2>
              <div
                className="max-w-2xl space-y-7 text-[18.5px] leading-[1.85] text-white/75"
                style={{ fontFamily: FONTS.display }}
              >
                {view.aboutBody.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </div>
            {view.aboutImage && <Photo src={view.aboutImage} alt="" className="mt-8 aspect-[16/9] w-full" width={IMG.story} />}
          </section>
        )}

        {/* ----------------------------- highlights -------------------------- */}
        {view.has.highlights && (
          <section className="mx-auto max-w-5xl px-6 sm:px-12">
            <ul className="grid border-t border-white/10 md:grid-cols-3">
              {view.highlights.map((h, hi) => (
                <li
                  key={hi}
                  className="border-b border-white/10 py-10 md:border-r md:px-8 md:last:border-r-0 md:first:pl-0"
                >
                  <h3 className="text-[12px] uppercase tracking-[0.22em] text-white">
                    {h.title}
                  </h3>
                  <p className="mt-4 text-[15px] leading-[1.9] text-white/50">{h.body}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ------------------------------- menu ------------------------------ */}
        {view.has.menu && (
          <section id="menu" className="mx-auto max-w-2xl px-6 py-28 text-center sm:px-12">
            <h2
              className="text-[clamp(1.7rem,3.8vw,2.6rem)] uppercase tracking-[0.14em] text-white"
              style={{ fontFamily: FONTS.display }}
            >
              {view.menuTitle ?? 'Selections'}
            </h2>

            <div className="mt-16 space-y-16">
              {view.menu.map((section, si) => (
                <div key={si}>
                  <h3 className="text-[10.5px] uppercase tracking-[0.36em] text-[var(--s-accent)]">
                    {section.name}
                  </h3>
                  <ul className="mt-8 space-y-8">
                    {section.items.map((item) => (
                      <li key={item.id}>
                        <p className="text-[18px] tracking-wide text-white" style={{ fontFamily: FONTS.display }}>
                          {item.name}
                        </p>
                        {item.description && (
                          <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-[1.9] text-white/40">
                            {item.description}
                          </p>
                        )}
                        <p className="mt-2 text-[12.5px] tracking-[0.2em] text-[var(--s-accent)]">
                          {item.price}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <p className="mt-16">
              <a
                href={view.menuUrl}
                className="border-b border-white/25 pb-1.5 text-[11px] uppercase tracking-[0.3em] text-white/70"
              >
                The complete carte
              </a>
            </p>
          </section>
        )}

        {/* ------------------------------- quote ----------------------------- */}
        {view.quote && (
          <section className="border-y border-white/10 py-24">
            <div className="mx-auto max-w-2xl px-6 text-center sm:px-12">
              <blockquote
                className="text-[clamp(1.3rem,3vw,1.9rem)] italic leading-[1.6] text-white/85"
                style={{ fontFamily: FONTS.display }}
              >
                “{view.quote.text}”
              </blockquote>
              {view.quote.by && <p className="mt-7 text-[10.5px] uppercase tracking-[0.36em] text-[var(--s-accent)]">{view.quote.by}</p>}
            </div>
          </section>
        )}

        {/* ------------------------------ gallery ---------------------------- */}
        {view.has.gallery && (
          <section id="gallery" className="grid grid-cols-2 md:grid-cols-3">
            <h2 className="website-section-heading">{view.galleryTitle ?? 'Gallery'}</h2>
            {view.gallery.map((src, i) => (
              <Photo
                key={src + i}
                src={src} width={IMG.gallery}
                alt=""
                className="aspect-[3/4] w-full opacity-80 transition-opacity hover:opacity-100"
              />
            ))}
          </section>
        )}

        {/* ------------------------------- visit ----------------------------- */}
        {view.has.visit && (
          <section id="visit" className="mx-auto max-w-5xl px-6 py-28 sm:px-12">
            <h2 className="website-section-heading">{view.visitTitle ?? 'Visit'}</h2>
            <div className="grid gap-x-16 gap-y-12 md:grid-cols-3">
              {view.has.hours && (
                <div>
                  <h3 className="text-[10.5px] uppercase tracking-[0.32em] text-[var(--s-accent)]">
                    Hours
                  </h3>
                  <ul className="mt-6 space-y-3">
                    {view.hoursSummary.map((h) => (
                      <li key={h.days} className="text-[13.5px] leading-relaxed">
                        <span className="block uppercase tracking-[0.18em] text-white/45">
                          {h.days}
                        </span>
                        <span className="text-white/85">{h.value}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {view.has.contact && (
                <div>
                  <h3 className="text-[10.5px] uppercase tracking-[0.32em] text-[var(--s-accent)]">
                    Address
                  </h3>
                  <address className="mt-6 space-y-3 not-italic text-[13.5px] leading-[1.9] text-white/75">
                    {view.address && <p>{view.address}</p>}
                    {view.phoneHref && (
                      <p>
                        <a href={view.phoneHref} className="hover:text-white">
                          {view.phone}
                        </a>
                      </p>
                    )}
                    {view.email && (
                      <p>
                        <a href={`mailto:${view.email}`} className="hover:text-white">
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
                          className="border-b border-white/25 pb-0.5 uppercase tracking-[0.2em] text-[var(--s-accent)]"
                        >
                          Directions
                        </a>
                      </p>
                    )}
                  </address>
                </div>
              )}

              {view.has.map ? (
                <iframe
                  src={view.mapEmbedUrl ?? ''}
                  title={`Map to ${view.name}`}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="aspect-square w-full border border-white/10 opacity-70 grayscale invert"
                />
              ) : (
                view.socials.length > 0 && (
                  <div>
                    <h3 className="text-[10.5px] uppercase tracking-[0.32em] text-[var(--s-accent)]">
                      Elsewhere
                    </h3>
                    <ul className="mt-6 space-y-3">
                      {view.socials.map((s) => (
                        <li key={s.key}>
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[13.5px] uppercase tracking-[0.18em] text-white/60 hover:text-white"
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

      <footer className="border-t border-white/10 px-6 py-10 sm:px-12">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4">
          <span
            className="text-[13px] uppercase tracking-[0.3em] text-white/70"
            style={{ fontFamily: FONTS.display }}
          >
            {view.name}
          </span>
          <span className="text-[11px] uppercase tracking-[0.24em] text-white/30">
            © {view.year}
          </span>
        </div>
      </footer>
    </div>
  );
}
