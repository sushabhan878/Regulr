import Link from 'next/link';
import QRCode from 'qrcode';
import { HeroStage } from '@/components/landing/hero-stage';
import { Icon, type IconName } from '@/components/ui/icon';
import { brand } from '@/lib/brand';
import { demoMenuUrl, landingHref } from '@/lib/platform/landing';

const LOOP = ['Scan', 'Order', 'Serve', 'Remember', 'Reward', 'Return'];

const STEPS = [
  { title: 'Tell us about your restaurant', body: 'Your restaurant’s name and how to reach you. Two minutes.' },
  { title: 'Get your dashboard', body: 'We’ll email you a link to set your password and open your dashboard.' },
  { title: 'Print your QR codes', body: 'Add your dishes and photos, print the codes from the dashboard, and take your first order.' },
];

const FACTS: { value: number; unit?: string; label: string }[] = [
  { value: 0, label: 'apps for your guests to install' },
  { value: 2, unit: 'min', label: 'to tell us about your restaurant' },
  { value: 6, label: 'games built in, plus spin-to-win' },
  { value: 1, label: 'dashboard for all of it' },
];

const PERKS = [
  { title: `Full ${brand.name} dashboard access`, body: 'QR menu, order board, customers, offers, games and your website.' },
  { title: 'Feedback and support', body: 'A direct line to us for questions and requests.' },
  { title: 'Help with setting up', body: 'We get your menu, tables and QR codes ready with you.' },
  { title: 'Free monthly maintenance', body: 'Updates and upkeep every month, at no extra cost.' },
];

/** What the same plans will cost once the early-bird offer has closed. */
const STANDARD = [
  { name: 'Monthly', price: '2,499', suffix: '+ GST / month' },
  { name: 'Yearly', price: '14,999', suffix: '/ year' },
];

const FAQ = [
  {
    q: 'Do my guests need to install an app?',
    a: 'No. The menu opens in the phone’s browser straight from the QR code, on any phone.',
  },
  {
    q: 'Can I change the menu myself?',
    a: 'Yes. Prices, photos, categories and what is in stock change from your dashboard and show up for guests straight away.',
  },
  {
    q: 'Can my staff use it?',
    a: 'Yes. Add managers and staff with their own sign-in. Staff work the order board; only owners and managers change the menu.',
  },
  {
    q: 'Can I use my own domain?',
    a: 'Yes. Connect your own domain for the menu, the website or the dashboard from the Profile page.',
  },
  {
    q: 'Who owns the customer list?',
    a: 'You do. Export it whenever you like.',
  },
];

const BOARD: { title: string; tickets: { table: number; note: string; hot?: boolean }[] }[] = [
  { title: 'New', tickets: [{ table: 4, note: '2 items · ₹578', hot: true }] },
  { title: 'Preparing', tickets: [{ table: 7, note: '3 items · ₹1,140' }, { table: 9, note: '1 item · ₹229' }] },
  { title: 'Ready', tickets: [{ table: 2, note: '2 items · ₹620' }] },
];

const stock = (id: string, w: number) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`;

export default async function LandingPage() {
  const signup = await landingHref('/signup');
  const demo = demoMenuUrl();
  // The code on the table tent is a real one whenever there is a demo menu to
  // point it at; in local development it is only a drawing.
  const scannable = demo.startsWith('http');
  const qr = qrPath(scannable ? demo : 'https://example.com/menu?table=4');

  return (
    <main>
      {/* ------------------------------- hero ------------------------------- */}
      <section className="lp-hero relative px-5 pb-24 pt-32 text-center sm:px-8 sm:pt-40 lg:pb-32">
        <div className="lp-hero-bg" aria-hidden="true">
          <span className="lp-orb lp-orb-1" />
          <span className="lp-orb lp-orb-2" />
          <span className="lp-orb lp-orb-3" />
        </div>

        <div className="mx-auto max-w-6xl">
          <p className="lp-fade">
            <span className="lp-pill">
              <b>EARLY ACCESS</b> For restaurants, cafés and bars
            </span>
          </p>

          <h1 className="lp-display lp-h1 mx-auto mt-7 max-w-[15ch]">
            <Words text="Turn every table into an order, and every order into a" />{' '}
            <span className="lp-w">
              <span className="lp-serif lp-grad" style={{ '--i': 12 } as React.CSSProperties}>
                regulr.
              </span>
            </span>
          </h1>

          <p className="lp-fade mx-auto mt-7 max-w-2xl text-[17px] leading-relaxed text-muted sm:text-[19px]" style={{ '--d': '700ms' } as React.CSSProperties}>
            A QR menu your guests order from, a live order board for your counter, and a customer list with offers
            that bring people back. One dashboard, no app to install.
          </p>

          <div className="lp-fade mt-9 flex flex-wrap justify-center gap-3" style={{ '--d': '820ms' } as React.CSSProperties}>
            <Link href={signup} className="lp-btn lp-btn-primary">
              Get started <Icon name="arrow-right" size={17} className="lp-arrow" />
            </Link>
            <a href={demo} target="_blank" rel="noreferrer" className="lp-btn lp-btn-ghost">
              See a live demo menu <Icon name="external-link" size={16} />
            </a>
          </div>

          <ul className="lp-fade mt-7 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[13.5px] text-muted" style={{ '--d': '940ms' } as React.CSSProperties}>
            {['No app for guests to install', 'Live in an afternoon', 'Your customer list stays yours'].map((line) => (
              <li key={line} className="flex items-center gap-1.5">
                <Icon name="check" size={14} strokeWidth={2.6} className="text-accent" /> {line}
              </li>
            ))}
          </ul>
        </div>

        <div className="mx-auto mt-16 max-w-[1180px] sm:mt-20">
          <HeroStage />
        </div>
      </section>

      {/* ------------------------------ the loop ----------------------------- */}
      <div className="lp-band" aria-hidden="true">
        <div className="lp-band-track">
          {[0, 1].map((copy) => (
            <div key={copy}>
              {[...LOOP, ...LOOP].map((word, i) => (
                <span key={i} className="flex items-center gap-[2.2rem]">
                  {word} <Icon name="spark" size={26} filled strokeWidth={0} />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ----------------------------- features ----------------------------- */}
      <section id="features" className="mx-auto max-w-7xl px-5 pb-10 pt-28 sm:px-8 sm:pt-40">
        <div data-r className="max-w-3xl">
          <p className="lp-eyebrow">What you get</p>
          <h2 className="lp-display lp-h2 mt-5">
            Everything from the scan to the <span className="lp-serif lp-grad">next visit.</span>
          </h2>
          <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-muted">
            Built for how restaurants in India actually work: UPI-era guests, busy counters, and regulars who matter.
          </p>
        </div>

        <div className="mt-14 grid gap-4 lg:grid-cols-12">
          {/* QR on every table */}
          <article data-r className="lp-card grid items-center gap-8 p-7 sm:grid-cols-[1fr_auto] sm:p-10 lg:col-span-7">
            <div>
              <FeatureHead icon="qr" title="A QR code on every table" />
              <p className="mt-3 max-w-md text-[16px] leading-relaxed text-muted">
                Guests scan, browse photos and prices, and order from their seat. The table is already filled in.
              </p>
              <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-[13.5px] font-medium">
                <span className="lp-live" />
                {scannable ? 'Go on, scan it. It opens a real menu.' : 'Every table gets its own code.'}
              </p>
            </div>
            <div className="flex justify-center sm:pr-4">
              <div className="lp-tent">
                <svg
                  viewBox={`0 0 ${qr.size} ${qr.size}`}
                  shapeRendering="crispEdges"
                  className="block w-full"
                  role="img"
                  aria-label={scannable ? 'QR code that opens the demo menu' : 'A sample QR code'}
                >
                  <path d={qr.d} fill="#1a120b" />
                </svg>
                <span className="lp-scan" aria-hidden="true" />
                <p className="mt-3 font-heading text-[17px] font-extrabold tracking-tight">Scan to order</p>
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[#8a7c6f]">Table 4</p>
              </div>
            </div>
          </article>

          {/* Order board */}
          <article data-r style={{ '--d': '90ms' } as React.CSSProperties} className="lp-card flex flex-col p-7 sm:p-10 lg:col-span-5">
            <FeatureHead icon="list" title="A live order board" />
            <p className="mt-3 text-[16px] leading-relaxed text-muted">
              New orders appear on the counter screen at once. Move them from preparing to ready to served.
            </p>
            <div className="mt-8 grid flex-1 grid-cols-3 gap-2.5" aria-hidden="true">
              {BOARD.map((col) => (
                <div key={col.title} className="rounded-2xl border border-white/[0.07] bg-black/25 p-2.5">
                  <p className="mb-2.5 flex items-center justify-between px-1 text-[11.5px] font-semibold uppercase tracking-wider text-muted">
                    {col.title} <span className="text-fg">{col.tickets.length}</span>
                  </p>
                  <div className="space-y-2">
                    {col.tickets.map((t) => (
                      <div key={t.table} className={`lp-ticket ${t.hot ? 'lp-ticket-hot' : ''}`}>
                        <p className="font-heading text-[14px] font-bold">Table {t.table}</p>
                        <p className="mt-0.5 text-[11.5px] text-muted">{t.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </article>

          {/* Customers */}
          <article data-r className="lp-card flex flex-col p-7 sm:p-9 lg:col-span-4">
            <FeatureHead icon="users" title="Customers you can reach again" />
            <p className="mt-3 text-[15.5px] leading-relaxed text-muted">
              Every order comes with a name, a birthday, a mobile number and an email verified with a one-time code.
              Export the list any time.
            </p>
            <div className="mt-8 space-y-2" aria-hidden="true">
              {[
                { i: 'MI', n: 'Meera Iyer', d: '9 visits', c: '#ffb830', icon: 'cake' as IconName },
                { i: 'AS', n: 'Aarav Shah', d: 'First visit', c: '#7ee081', icon: 'check-circle' as IconName },
                { i: 'FS', n: 'Fatima Sheikh', d: '6 visits', c: '#ff8a4d', icon: 'phone' as IconName },
              ].map((c) => (
                <div key={c.n} className="lp-row">
                  <span className="lp-avatar" style={{ background: c.c }}>{c.i}</span>
                  <div>
                    <p className="text-[14px] font-semibold">{c.n}</p>
                    <p className="text-[12.5px] text-muted">{c.d}</p>
                  </div>
                  <Icon name={c.icon} size={16} className="ml-auto text-muted" />
                </div>
              ))}
            </div>
          </article>

          {/* Offers */}
          <article data-r style={{ '--d': '90ms' } as React.CSSProperties} className="lp-card flex flex-col p-7 sm:p-9 lg:col-span-4">
            <FeatureHead icon="tag" title="Offers that bring people back" />
            <p className="mt-3 text-[15.5px] leading-relaxed text-muted">
              Coupons, birthday treats, offers for first visits and for guests you have not seen in a while.
            </p>
            <div className="relative mt-8 min-h-[240px] flex-1" aria-hidden="true">
              <Coupon n={1} kicker="Birthday treat" title="Free dessert" value="🎂" />
              <Coupon n={2} kicker="First visit" title="Welcome offer" value="10%" />
              <Coupon n={3} kicker="We miss you" title="Come back soon" value="₹100" />
            </div>
          </article>

          {/* Games */}
          <article data-r style={{ '--d': '180ms' } as React.CSSProperties} className="lp-card flex flex-col p-7 sm:p-9 lg:col-span-4">
            <FeatureHead icon="gamepad" title="Games while they wait" />
            <p className="mt-3 text-[15.5px] leading-relaxed text-muted">
              Spin-to-win prizes and six quick games keep tables entertained, and the prizes become their next visit.
            </p>
            <div className="mt-8 flex min-h-[210px] flex-1 items-center justify-center" aria-hidden="true">
              <div className="lp-wheel-wrap">
                <span className="lp-wheel-pin" />
                <div className="lp-wheel" />
              </div>
            </div>
          </article>

          {/* Website */}
          <article data-r className="lp-card grid gap-10 px-7 pt-7 sm:px-10 sm:pt-10 lg:col-span-12 lg:grid-cols-[0.8fr_1.2fr]">
            <div className="pb-2 lg:pb-10">
              <FeatureHead icon="store" title="A website, ready made" />
              <p className="mt-3 max-w-md text-[16px] leading-relaxed text-muted">
                Start from one of six designs and shape it section by section. It fills itself from your menu and
                profile, and works on your own domain too.
              </p>
              <div className="mt-7 flex items-center gap-2" aria-hidden="true">
                {['#c8a15a', '#ff6224', '#f2c14e', '#e63946', '#2a9d8f', '#b5651d'].map((c, i) => (
                  <span
                    key={c}
                    className={`h-7 w-7 rounded-full border-2 ${i === 1 ? 'border-white' : 'border-transparent'}`}
                    style={{ background: c }}
                  />
                ))}
                <span className="ml-2 text-[13px] text-muted">Six designs to start from</span>
              </div>
            </div>
            <div className="lp-browser self-end" aria-hidden="true">
              <div className="flex items-center gap-2 border-b border-white/[0.08] px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="ml-3 flex-1 truncate rounded-full bg-white/[0.06] px-4 py-1.5 text-[12.5px] text-muted">
                  yourrestaurant.com
                </span>
              </div>
              <div className="lp-browser-shot" style={{ backgroundImage: `url(${stock('1590846406792-0adc7f938f1d', 1200)})` }}>
                <div className="relative flex h-full flex-col justify-center px-7 sm:px-10">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#ffc24a]">Open tonight till 11</p>
                  <p className="lp-serif mt-2 text-[clamp(1.6rem,3.4vw,2.9rem)] leading-none">Spice Route Kitchen</p>
                  <p className="mt-3 flex gap-2 text-[12px] font-semibold">
                    <span className="rounded-full bg-[#ff6224] px-3.5 py-1.5 text-[#1a0b02]">See the menu</span>
                    <span className="rounded-full border border-white/30 px-3.5 py-1.5">Find us</span>
                  </p>
                </div>
              </div>
            </div>
          </article>
        </div>

        {/* A few true numbers. */}
        <dl data-r className="mt-4 grid grid-cols-2 overflow-hidden rounded-[28px] border border-white/[0.08] lg:grid-cols-4">
          {FACTS.map((f, i) => (
            <div
              key={f.label}
              className={`border-white/[0.08] p-6 sm:p-9 ${i % 2 === 1 ? 'border-l' : ''} ${i >= 2 ? 'border-t lg:border-t-0' : ''} ${i === 2 ? 'lg:border-l' : ''}`}
            >
              <dd className="lp-display text-[clamp(2.6rem,5.5vw,4.6rem)]">
                <span data-count={f.value}>{f.value}</span>
                {f.unit && <span className="ml-1.5 text-[0.4em] font-semibold tracking-normal text-muted">{f.unit}</span>}
              </dd>
              <dt className="mt-3 max-w-[18ch] text-[14.5px] leading-snug text-muted">{f.label}</dt>
            </div>
          ))}
        </dl>
      </section>

      {/* ---------------------------- how it works -------------------------- */}
      <section id="how" className="mx-auto max-w-7xl px-5 py-28 sm:px-8 sm:py-40">
        <div data-r className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="lp-eyebrow">How it works</p>
            <h2 className="lp-display lp-h2 mt-5">
              Live in an <span className="lp-serif lp-grad">afternoon.</span>
            </h2>
          </div>
          <Link href={signup} className="lp-btn lp-btn-ghost">
            Start now <Icon name="arrow-right" size={16} />
          </Link>
        </div>
        <ol className="mt-16 grid gap-x-8 gap-y-12 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} data-r style={{ '--d': `${i * 140}ms` } as React.CSSProperties} className="lp-step">
              <span className="lp-num" aria-hidden="true">0{i + 1}</span>
              <h3 className="mt-7 font-heading text-[23px] font-bold tracking-tight">{s.title}</h3>
              <p className="mt-2.5 max-w-sm text-[16px] leading-relaxed text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ------------------------------ pricing ----------------------------- */}
      <section id="pricing" className="relative mx-auto max-w-7xl px-5 pb-28 sm:px-8 sm:pb-40">
        <div data-r className="mx-auto max-w-3xl text-center">
          <p className="lp-eyebrow">Pricing</p>
          <h2 className="lp-display lp-h2 mt-5">
            Early-bird pricing, <span className="lp-serif lp-grad">while it lasts.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-muted">
            Two ways to start while we onboard our first restaurants. Both come with everything below.
          </p>
        </div>

        <div className="mx-auto mt-14 grid max-w-5xl gap-5 lg:grid-cols-2">
          {/* Monthly */}
          <article data-r className="lp-card flex flex-col p-7 sm:p-10">
            <p className="flex min-h-[28px] items-center text-[12.5px] font-bold uppercase tracking-[0.18em] text-muted">Monthly</p>
            <p className="mt-2 font-heading text-[26px] font-bold leading-tight tracking-tight">Pay as you go.</p>
            <p className="mt-7 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="lp-price">
                <span className="lp-rupee">₹</span>1,499
              </span>
              <span className="text-[15px] font-medium text-muted">+ GST / month</span>
            </p>
            <p className="mt-2 text-[14px] text-muted">
              Early-bird rate. <s className="opacity-70">₹2,499</s> after the offer.
            </p>
            <Perks />
            <Link href={signup} className="lp-btn lp-btn-ghost mt-9 w-full">
              Start monthly <Icon name="arrow-right" size={17} />
            </Link>
          </article>

          {/* Lifetime */}
          <div data-r style={{ '--d': '120ms' } as React.CSSProperties} className="lp-ring flex flex-col">
            <article className="flex flex-1 flex-col p-7 sm:p-10">
              <div className="flex min-h-[28px] flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-2.5 text-[12.5px] font-bold uppercase tracking-[0.18em] text-accent">
                  <span className="lp-live" /> Lifetime
                </p>
                <span className="lp-badge">Early bird · first 50 restaurants</span>
              </div>
              <p className="mt-2 font-heading text-[26px] font-bold leading-tight tracking-tight">Pay once. Yours for good.</p>
              <p className="mt-7 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="lp-price lp-grad">
                  <span className="lp-rupee">₹</span>19,999
                </span>
                <span className="text-[15px] font-medium text-muted">one time</span>
              </p>
              <p className="mt-2 text-[14px] text-muted">No monthly bill, ever. Only for the first 50 restaurants.</p>
              <Perks />
              <Link href={signup} className="lp-btn lp-btn-primary mt-9 w-full">
                Claim lifetime access <Icon name="arrow-right" size={17} className="lp-arrow" />
              </Link>
            </article>
          </div>
        </div>

        {/* What it costs later, one click away. */}
        <details data-r className="lp-later mx-auto mt-10 max-w-5xl">
          <summary>
            See our standard pricing, after the early-bird offer
            <Icon name="chevron-down" size={17} className="lp-later-chev" />
          </summary>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {STANDARD.map((plan) => (
              <div key={plan.name} className="rounded-[22px] border border-white/[0.08] bg-white/[0.025] p-6 sm:p-7">
                <p className="text-[12.5px] font-bold uppercase tracking-[0.18em] text-muted">{plan.name}</p>
                <p className="mt-3 flex flex-wrap items-baseline gap-x-2.5">
                  <span className="lp-display text-[clamp(2rem,4vw,2.8rem)]">
                    <span className="lp-rupee">₹</span>{plan.price}
                  </span>
                  <span className="text-[14.5px] font-medium text-muted">{plan.suffix}</span>
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-center text-[14px] text-muted">
            These prices start once the early-bird offer has closed. Everything above is included in both.
          </p>
        </details>
      </section>

      {/* -------------------------------- faq ------------------------------- */}
      <section id="faq" className="mx-auto grid max-w-7xl gap-10 px-5 pb-28 sm:px-8 sm:pb-40 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div data-r className="lg:sticky lg:top-32 lg:self-start">
          <p className="lp-eyebrow">FAQ</p>
          <h2 className="lp-display lp-h2 mt-5">
            Questions, <span className="lp-serif lp-grad">answered.</span>
          </h2>
        </div>
        <div data-r className="lp-faq border-t border-white/[0.08]">
          {FAQ.map((f, i) => (
            <details key={f.q} open={i === 0}>
              <summary>
                {f.q}
                <span className="lp-plus" aria-hidden="true" />
              </summary>
              <p className="max-w-2xl pb-7 text-[16.5px] leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ---------------------------- closing CTA --------------------------- */}
      <section className="px-3 pb-20 sm:px-6 sm:pb-28">
        <div data-r className="lp-cta mx-auto max-w-7xl px-6 py-16 text-center sm:px-12 sm:py-24">
          <h2 className="lp-display mx-auto max-w-[16ch] text-[clamp(2.4rem,6.4vw,5.6rem)]">
            Your next regular is already at <span className="lp-serif">table four.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-[17px] font-medium leading-relaxed opacity-80 sm:text-[19px]">
            {brand.contactWhatsApp
              ? 'Ready when you are. Start now, or message us on WhatsApp.'
              : 'Ready when you are. It takes two minutes to start.'}
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href={signup} className="lp-btn bg-[#1a0b02] text-[#f7f0e6] hover:-translate-y-0.5">
              Get started <Icon name="arrow-right" size={17} />
            </Link>
            {brand.contactWhatsApp && (
              <a
                href={`https://wa.me/${brand.contactWhatsApp}`}
                target="_blank"
                rel="noreferrer"
                className="lp-btn border border-[#1a0b02]/40 hover:bg-[#1a0b02]/10"
              >
                WhatsApp us
              </a>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

/** Headline text split into words, so each can rise in on its own beat. */
function Words({ text }: { text: string }) {
  return text.split(' ').map((word, i) => (
    <span key={i}>
      <span className="lp-w">
        <span style={{ '--i': i } as React.CSSProperties}>{word}</span>
      </span>{' '}
    </span>
  ));
}

function FeatureHead({ icon, title }: { icon: IconName; title: string }) {
  return (
    <>
      <span className="lp-icon">
        <Icon name={icon} size={20} />
      </span>
      <h3 className="mt-6 font-heading text-[25px] font-bold leading-tight tracking-tight">{title}</h3>
    </>
  );
}

/** What every plan comes with. The same list on both cards, on purpose. */
function Perks() {
  return (
    <ul className="mt-8 flex-1 space-y-4 border-t border-white/[0.08] pt-8">
      {PERKS.map((perk) => (
        <li key={perk.title} className="flex items-start gap-3.5">
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-accent-fg">
            <Icon name="check" size={12} strokeWidth={3.4} />
          </span>
          <span>
            <span className="block text-[16px] font-semibold leading-snug">{perk.title}</span>
            <span className="mt-0.5 block text-[14px] leading-snug text-muted">{perk.body}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Coupon({ n, kicker, title, value }: { n: 1 | 2 | 3; kicker: string; title: string; value: string }) {
  return (
    <div className={`lp-coupon lp-coupon-${n}`}>
      <div>
        <p className="font-body text-[10.5px] font-bold uppercase tracking-[0.14em] opacity-70">{kicker}</p>
        <p className="mt-1 text-[18px] font-extrabold leading-tight tracking-tight">{title}</p>
      </div>
      <div>{value}</div>
    </div>
  );
}

/** A QR code as one SVG path, with its quiet zone, drawn by hand so it can sit on the table tent. */
function qrPath(text: string): { d: string; size: number } {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const quiet = 2;
  let d = '';
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (modules.data[y * modules.size + x]) d += `M${x + quiet} ${y + quiet}h1v1h-1z`;
    }
  }
  return { d, size: modules.size + quiet * 2 };
}
