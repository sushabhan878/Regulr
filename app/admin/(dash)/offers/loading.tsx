import { PageSkeleton } from '@/components/admin/page-skeleton';

export default function Loading() {
  return (
    <PageSkeleton
      title="Offers"
      subtitle="Discounts, birthday treats, win-back coupons and wheel prizes"
      variant="cards"
    />
  );
}
