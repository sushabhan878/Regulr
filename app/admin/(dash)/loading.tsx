import { PageSkeleton } from '@/components/admin/page-skeleton';

export default function Loading() {
  return (
    <PageSkeleton
      title="Overview"
      subtitle="Today at a glance"
      variant="overview"
    />
  );
}
