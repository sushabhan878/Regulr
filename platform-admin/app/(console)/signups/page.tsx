import type { Metadata } from 'next';
import { Signups } from '@/components/signups';
import { platformDomain } from '@/lib/config';
import { listSignups } from '@/lib/data';

export const metadata: Metadata = { title: 'Signup requests' };
export const dynamic = 'force-dynamic';

export default async function SignupsPage() {
  return <Signups rows={await listSignups()} domain={platformDomain()} />;
}
