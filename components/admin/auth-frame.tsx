import { BrandMark } from '@/components/ui/brand-mark';
import { Icon, type IconName } from '@/components/ui/icon';
import { brand } from '@/lib/brand';

const POINTS: { icon: IconName; text: string }[] = [
  { icon: 'list', text: 'Every order, live on the board' },
  { icon: 'utensils', text: 'Menu, prices and photos, changed in seconds' },
  { icon: 'users', text: 'Your customers and the offers that bring them back' },
];

/**
 * The frame around the dashboard's sign-in and set-password forms: the brand
 * on one side, the form on the other. On a phone only the form shows, under
 * the logo.
 */
export function AuthFrame({ restaurantName, children }: { restaurantName?: string | null; children: React.ReactNode }) {
  return (
    <div className="auth">
      <aside className="auth-side p-12 xl:p-16">
        <p className="flex items-center gap-3 font-heading text-[22px] font-bold tracking-tight">
          <BrandMark size={40} /> {brand.name}
        </p>
        <div className="my-auto max-w-lg py-12">
          <h2 className="auth-title">
            Tonight’s service, on <span className="auth-accent">one screen.</span>
          </h2>
          <ul className="mt-10 space-y-4">
            {POINTS.map((p) => (
              <li key={p.text} className="flex items-center gap-3.5 text-[16.5px] text-fg/90">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border border-accent/35 bg-accent/10 text-accent">
                  <Icon name={p.icon} size={18} />
                </span>
                {p.text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[13.5px] text-muted">
          {restaurantName ? `${restaurantName} · ` : ''}Owner dashboard
        </p>
      </aside>

      <main className="auth-main">
        <div className="w-full max-w-[420px]">
          <p className="mb-7 flex items-center justify-center gap-2.5 font-heading text-[20px] font-bold tracking-tight lg:hidden">
            <BrandMark size={36} /> {brand.name}
          </p>
          {children}
        </div>
      </main>
    </div>
  );
}
