import { PageSkeleton } from '@/components/admin/page-skeleton';

export default function Loading() {
  return (
    <PageSkeleton
      title="Orders"
      subtitle="Refreshes on its own every 10 seconds"
      variant="board"
    />
  );
}
