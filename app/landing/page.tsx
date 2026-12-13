import Link from 'next/link';
import { Icon, type IconName } from '@/components/ui/icon';
import { brand } from '@/lib/brand';
import { demoMenuUrl, landingHref } from '@/lib/platform/landing';

const FEATURES: { icon: IconName; title: string; body: string }[] = [
  {
    icon: 'qr',
    title: 'A QR code on every table',
    body: 'Guests scan, browse photos and prices, and order from their seat. The table is already filled in.',
  },
  {
    icon: 'list',
    title: 'A live order board',
    body: 'New orders appear on the counter screen at once. Move them from preparing to ready to served.',
  },
  {
    icon: 'users',
    title: 'Customers you can reach again',
    body: 'Every order comes with a name, a birthday and a mobile number verified by OTP. Export the list any time.',
  },
  {
    icon: 'tag',
    title: 'Offers that bring people back',
    body: 'Coupons, birthday treats, offers for first visits and for guests you have not seen in a while.',
  },
  {
    icon: 'gamepad',
    title: 'Games while they wait',
    body: 'Spin-to-win prizes and six quick games keep tables entertained, and the prizes become their next visit.',
  },
  {
    icon: 'store',
    title: 'A website, ready made',
    body: 'Pick one of ten designs. It fills itself from your menu and profile, and works on your own domain too.',
  },
];

const STEPS = [
  { title: 'Tell us about your restaurant', body: 'Name, the address you want, and how to reach you. Two minutes.' },
  { title: 'Get your dashboard', body: 'We set it up with a starter menu and tables, and send you a link to set your password.' },
  { title: 'Print your QR codes', body: 'Add your dishes and photos, print the codes from the dashboard, and take your first order.' },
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

export default async function LandingPage() {
  const signup = await landingHref('/signup');
  return (
    <main>
      {/* ------------------------------- hero ------------------------------- */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-12 sm:px-6 md:grid-cols-[1.1fr_0.9fr] md:pt-20">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-accent-soft px-3 py-1 text-[13px] font-semibold text-accent">
            <Icon name="spark" size={14} /> For restaurants, cafés and bars
          </span>
          <h1 className="mt-4 text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl">
            Turn every table into an order, and every order into a regular.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-muted">
            A QR menu your guests order from, a live order board for your counter, and a customer list with offers
            that bring people back. One dashboard, no app to install.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href={signup}
              className="inline-flex items-center gap-2 rounded-control bg-accent px-5 py-3.5 font-semibold text-accent-fg shadow-glow"
            >
              Get started <Icon name="arrow-right" size={17} />
            </Link>
            <a
              href={demoMenuUrl()}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-control border border-border bg-surface px-5 py-3.5 font-semibold hover:bg-surface-2"
            >
              See a live demo menu <Icon name="external-link" size={16} />
            </a>
          </div>
        </div>

        <PhoneMock />
      </section>

      {/* ----------------------------- features ----------------------------- */}
      <section id="features" className="border-y border-border bg-surface py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight">Everything from the scan to the next visit</h2>
          <p className="mt-2 max-w-2xl text-muted">Built for how restaurants in India actually work: UPI-era guests, busy counters, and regulars who matter.</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="card p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-control bg-accent-soft text-accent">
                  <Icon name={f.icon} size={19} />
                </span>
                <h3 className="mt-4 text-lg font-bold">{f.title}</h3>
                <p className="mt-1.5 text-[15px] text-muted">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------- how it works -------------------------- */}
      <section id="how" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight">Live in an afternoon</h2>
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="card p-5">
              <span className="flex h-9 w-9 items-center justify-center rounded-pill bg-accent text-[15px] font-bold text-accent-fg">
                {i + 1}
              </span>
              <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
              <p className="mt-1.5 text-[15px] text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ------------------------------ pricing ----------------------------- */}
      <section id="pricing" className="border-y border-border bg-surface py-16">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight">Simple pricing, coming soon</h2>
          <p className="mx-auto mt-3 max-w-xl text-muted">
            We are onboarding our first restaurants now. Tell us about yours and we will walk you through it and the
            plan that fits.
          </p>
          <div className="card mx-auto mt-8 max-w-md p-6 text-left">
            <p className="text-[13px] font-semibold uppercase tracking-wide text-accent">Early access</p>
            <ul className="mt-4 space-y-2.5 text-[15px]">
              {[
                'QR menu and table ordering',
                'Live order board and staff accounts',
                'Verified customer list with export',
                'Offers, coupons and spin-to-win',
                'Website with ten designs',
                'Setup help from our team',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <Icon name="check" size={17} className="mt-0.5 text-success" /> {line}
                </li>
              ))}
            </ul>
            <Link
              href={signup}
              className="mt-6 flex items-center justify-center rounded-control bg-accent px-5 py-3.5 font-semibold text-accent-fg shadow-glow"
            >
              Get started
            </Link>
          </div>
        </div>
      </section>

      {/* -------------------------------- faq ------------------------------- */}
      <section id="faq" className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight">Questions</h2>
        <div className="mt-8 divide-y divide-border rounded-card border border-border bg-surface">
          {FAQ.map((f) => (
            <details key={f.q} className="group p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {f.q}
                <Icon name="chevron-down" size={18} className="shrink-0 text-muted transition group-open:rotate-180" />
              </summary>
              <p className="mt-2 text-[15px] text-muted">{f.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-10 rounded-card bg-accent p-6 text-accent-fg sm:flex sm:items-center sm:justify-between">
          <div>
            <p className="text-xl font-bold">Ready when you are.</p>
            <p className="mt-1 opacity-90">
              {brand.contactWhatsApp ? 'Start now, or message us on WhatsApp.' : 'It takes two minutes to start.'}
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2 sm:mt-0">
            {brand.contactWhatsApp && (
              <a
                href={`https://wa.me/${brand.contactWhatsApp}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-control border border-white/40 px-4 py-3 font-semibold"
              >
                WhatsApp us
              </a>
            )}
            <Link href={signup} className="rounded-control bg-white px-4 py-3 font-semibold text-accent">
              Get started
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

/** A drawn phone showing the guest menu, so the hero needs no image file. */
function PhoneMock() {
  const dishes = [
    { name: 'Paneer Tikka', price: '₹249', veg: true },
    { name: 'Butter Chicken', price: '₹329', veg: false },
    { name: 'Dal Makhani', price: '₹229', veg: true },
  ];
  return (
    <div className="relative mx-auto w-full max-w-[300px]" aria-hidden="true">
      <div className="absolute -inset-6 -z-10 rounded-[48px] bg-accent-soft blur-2xl" />
      <div className="rounded-[38px] border-[10px] border-fg bg-surface p-4 shadow-float">
        <div className="mx-auto mb-3 h-1.5 w-16 rounded-pill bg-border" />
        <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Table 4</p>
        <p className="text-lg font-bold">Spice Route Kitchen</p>
        <div className="mt-3 flex gap-1.5 text-[12px] font-semibold">
          <span className="rounded-pill bg-accent px-2.5 py-1 text-accent-fg">Starters</span>
          <span className="rounded-pill bg-surface-2 px-2.5 py-1 text-muted">Mains</span>
          <span className="rounded-pill bg-surface-2 px-2.5 py-1 text-muted">Desserts</span>
        </div>
        <div className="mt-3 space-y-2">
          {dishes.map((d) => (
            <div key={d.name} className="flex items-center gap-3 rounded-control border border-border p-2.5">
              <span className="h-11 w-11 shrink-0 rounded-control bg-surface-2" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-[14px] font-semibold">
                  <span className={`h-2 w-2 rounded-full ${d.veg ? 'bg-success' : 'bg-danger'}`} />
                  {d.name}
                </p>
                <p className="text-[13px] text-muted">{d.price}</p>
              </div>
              <span className="rounded-control border border-accent px-2 py-0.5 text-[12px] font-bold text-accent">ADD</span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between rounded-control bg-accent px-3 py-2.5 text-[13px] font-semibold text-accent-fg">
          <span>2 items · ₹578</span>
          <span>View cart →</span>
        </div>
      </div>
    </div>
  );
}
