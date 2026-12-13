import type { Metadata } from 'next';
import { SignupForm } from '@/components/landing/signup-form';
import { brand } from '@/lib/brand';
import { platformDomain, platformHost } from '@/lib/hostnames';

export const metadata: Metadata = { title: { absolute: `Get started · ${brand.name}` } };

export default function SignupPage() {
  return (
    <main className="mx-auto grid max-w-5xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[0.8fr_1.2fr]">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Get your restaurant online</h1>
        <p className="mt-3 text-muted">
          Tell us a little about your place. We set up your dashboard with a starter menu and tables, then send you a
          link to choose your password.
        </p>
        <ul className="mt-6 space-y-3 text-[15px]">
          {['No app for guests to install', 'Your menu, your prices, changed any time', 'Your customer list, yours to export'].map(
            (line) => (
              <li key={line} className="flex items-start gap-2">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" /> {line}
              </li>
            ),
          )}
        </ul>
      </div>
      <SignupForm addressPreview={platformDomain() ? platformHost('your-address', 'menu') : null} />
    </main>
  );
}
