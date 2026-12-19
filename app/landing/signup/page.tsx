import {availability} from '@/lib/billing/invoices';
export const dynamic='force-dynamic';
import type { Metadata } from 'next';
import { SignupForm } from '@/components/landing/signup-form';
import { Icon } from '@/components/ui/icon';
import { brand } from '@/lib/brand';

export const metadata: Metadata = { title: { absolute: `Get started · ${brand.name}` } };

export default async function SignupPage() {
  return (
    <main className="relative px-5 pb-24 pt-32 sm:px-8 sm:pt-40">
      <div className="lp-hero-bg" aria-hidden="true">
        <span className="lp-orb lp-orb-2" />
        <span className="lp-orb lp-orb-3" />
      </div>
      <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        <div className="lp-fade">
          <p className="lp-eyebrow">Get started</p>
          <h1 className="lp-display mt-5 text-[clamp(2.4rem,5vw,4.2rem)]">
            Get your restaurant <span className="lp-serif lp-grad">online.</span>
          </h1>
          <p className="mt-6 max-w-md text-[17px] leading-relaxed text-muted">
            Choose your plan and scan the QR code. Once we detect your payment, we will email you a link to open your dashboard.
          </p>
          <ul className="mt-9 space-y-4 text-[16px]">
            {['No app for guests to install', 'Your menu, your prices, changed any time', 'Your customer list, yours to export'].map(
              (line) => (
                <li key={line} className="flex items-center gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-accent-fg">
                    <Icon name="check" size={13} strokeWidth={3.4} />
                  </span>
                  {line}
                </li>
              ),
            )}
          </ul>
        </div>
        <div className="lp-fade" style={{ '--d': '150ms' } as React.CSSProperties}>
          <SignupForm lifetime={await availability()} />
        </div>
      </div>
    </main>
  );
}
