import type { Metadata } from 'next';
import { PageHeader } from '@/components/customer/page-header';
import { requireRestaurant } from '@/lib/data/restaurant';

export const metadata: Metadata = { title: 'Privacy notice' };
export const dynamic = 'force-dynamic';

export default async function PrivacyPage() {
  const r = await requireRestaurant();

  return (
    <>
      <PageHeader title="Privacy notice" subtitle={r.name} />
      <article className="space-y-4 px-4 py-5 text-[14px] leading-relaxed text-muted">
        <p>
          This notice explains what {r.name} collects when you order from your
          table, and what you can ask us to do with it. It is written to meet
          India&apos;s Digital Personal Data Protection Act, 2023.
        </p>

        <Section title="What we collect">
          <ul className="list-disc space-y-1 pl-5">
            <li>Your name, date of birth and mobile number.</li>
            <li>The orders you place, their amounts and the table you sat at.</li>
            <li>Offers you redeem, and prizes you win in the games.</li>
          </ul>
        </Section>

        <Section title="Why we collect it">
          <ul className="list-disc space-y-1 pl-5">
            <li>To send your order to the kitchen and attach it to your table.</li>
            <li>To verify that the mobile number is yours, by one-time code.</li>
            <li>
              To recognise you on your next visit, so you do not re-enter
              anything, and to send birthday and returning-guest offers.
            </li>
          </ul>
        </Section>

        <Section title="What we do not do">
          <ul className="list-disc space-y-1 pl-5">
            <li>We do not sell or rent your details to anybody.</li>
            <li>We never store your card details; payment happens at the counter.</li>
            <li>We do not store the one-time code itself, only a hash of it.</li>
          </ul>
        </Section>

        <Section title="How long we keep it">
          <p>
            Order history and your customer record are kept while you remain a
            customer. One-time codes are deleted within two days.
          </p>
        </Section>

        <Section title="Your rights">
          <p>
            You can ask us for a copy of your details, ask us to correct them, or
            ask us to delete them entirely. Speak to the counter or write to{' '}
            {r.email ? (
              <a className="font-semibold text-accent underline" href={`mailto:${r.email}`}>
                {r.email}
              </a>
            ) : (
              'the restaurant'
            )}
            {r.phone ? ` or call ${r.phone}` : ''}. We action deletion requests on
            the same day.
          </p>
        </Section>

        <Section title="Consent">
          <p>
            You give this consent at checkout, and you can withdraw it at any time
            by asking us to delete your record. Withdrawing it does not affect
            orders already placed.
          </p>
        </Section>

        <p className="pt-2 text-[12px]">
          {r.name}
          {r.address ? ` · ${r.address}` : ''}
        </p>
      </article>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-1.5 text-[15px] font-bold text-fg">{title}</h2>
      {children}
    </section>
  );
}
