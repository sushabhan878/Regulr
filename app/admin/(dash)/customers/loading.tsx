import { PageSkeleton } from '@/components/admin/page-skeleton';

export default function Loading() {
  return (
    <PageSkeleton
      title="Customers"
      subtitle="Every verified guest, with their mobile, email, visits and spend"
      variant="table"
    />
  );
}
