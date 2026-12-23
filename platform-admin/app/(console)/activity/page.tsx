import type { Metadata } from 'next';
import { recentAudit } from '@/lib/data';

export const metadata: Metadata = { title: 'Activity' };
export const dynamic = 'force-dynamic';

const LABEL: Record<string, string> = {
  'restaurant.create': 'Created',
  'restaurant.suspend': 'Suspended',
  'restaurant.reactivate': 'Reactivated',
  'restaurant.open': 'Opened the dashboard of',
  'owner.setup_link': 'Made a set-password link for',
  'signup.contacted': 'Marked a signup request contacted',
  'signup.rejected': 'Rejected a signup request',
  'signup.new': 'Reopened a signup request',
};

export default async function ActivityPage() {
  const rows = await recentAudit(200);
  return (
    <section>
      <h1 className="console-title">Activity</h1>
      {rows.length === 0 ? (
        <p className="mt-4 text-[14.5px] text-muted">Nothing yet.</p>
      ) : (
        <ul className="card mt-6 divide-y divide-line px-4 sm:px-5">
          {rows.map((a) => (
            <li key={a.id} className="grid items-baseline gap-1 py-4 text-sm [overflow-wrap:anywhere] md:grid-cols-[1.3fr_1fr_auto] md:gap-4">
              <span className="font-medium">
                {LABEL[a.action] ?? a.action}
                {a.action.startsWith('signup.') ? '' : ` ${a.restaurantName ?? 'a removed restaurant'}`}
              </span>
              <span className="text-muted">by {a.actorEmail ?? 'the system'}</span>
              <time className="text-[13px] tabular-nums text-muted md:w-48 md:text-right" dateTime={a.createdAt}>
                {new Date(a.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata' })}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
