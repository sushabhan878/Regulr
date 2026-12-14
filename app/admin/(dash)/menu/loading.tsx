import { PageSkeleton } from '@/components/admin/page-skeleton';

export default function Loading() {
  return (
    <PageSkeleton
      title="Menu"
      subtitle="Categories, dishes, photos and availability. Guests see changes on their next refresh."
      variant="split"
    />
  );
}
