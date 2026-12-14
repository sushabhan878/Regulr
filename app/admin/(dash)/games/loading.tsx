import { PageSkeleton } from '@/components/admin/page-skeleton';

export default function Loading() {
  return (
    <PageSkeleton
      title="Games"
      subtitle="Which games guests can play, and what the wheel gives away"
      variant="form-preview"
    />
  );
}
