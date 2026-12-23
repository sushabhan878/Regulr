import type { Metadata } from 'next';
import { Signups } from '@/components/signups';
import { platformDomain } from '@/lib/config';
import { listSignups } from '@/lib/data';

export const metadata: Metadata = { title: 'Signup requests' };
export const dynamic = 'force-dynamic';

export default async function SignupsPage() {
  return (
    <div className="space-y-6">
      <h1 className="console-title">Signup requests</h1>
      <Signups rows={await listSignups()} domain={platformDomain()} />
    </div>
  );
}
