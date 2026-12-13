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
    <section className="card p-4">
      <h2 className="text-lg font-bold">Activity</h2>
      <p className="text-[14px] text-muted">Everything done from this console, newest first.</p>
      {rows.length === 0 ? (
        <p className="mt-4 text-[14.5px] text-muted">Nothing yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {rows.map((a) => (
            <li key={a.id} className="flex flex-wrap items-baseline gap-x-2 py-2.5 text-[14px]">
              <span className="font-medium">
                {LABEL[a.action] ?? a.action}
                {a.action.startsWith('signup.') ? '' : ` ${a.restaurantName ?? 'a removed restaurant'}`}
              </span>
              <span className="text-muted">by {a.actorEmail ?? 'the system'}</span>
              <time className="ml-auto text-[13px] text-muted" dateTime={a.createdAt}>
                {new Date(a.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata' })}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
