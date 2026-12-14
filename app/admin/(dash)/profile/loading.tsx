import { PageSkeleton } from '@/components/admin/page-skeleton';

export default function Loading() {
  return (
    <PageSkeleton
      title="Profile"
      subtitle="Your account, the team, your web addresses, your website and the restaurant's details"
      variant="form"
    />
  );
}
