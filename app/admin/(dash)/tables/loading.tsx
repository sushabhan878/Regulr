import { PageSkeleton } from '@/components/admin/page-skeleton';

export default function Loading() {
  return (
    <PageSkeleton
      title="Tables & QR"
      subtitle="One QR per table. Scanning it opens the menu with that table already selected."
      variant="cards"
    />
  );
}
