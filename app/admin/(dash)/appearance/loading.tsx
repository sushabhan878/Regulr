import { PageSkeleton } from '@/components/admin/page-skeleton';

export default function Loading() {
  return (
    <PageSkeleton
      title="Appearance"
      subtitle="Theme, accent colour, logo and cover image for the guest app"
      variant="form-preview"
    />
  );
}
