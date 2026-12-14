import { PageTitle } from '@/components/admin/page-title';
import { cn } from '@/lib/utils';

/**
 * What a dashboard screen shows the instant its tab is clicked, while the
 * server works out the real one (each section's `loading.tsx`).
 *
 * The title and subtitle are the real ones, so the header never changes when
 * the content lands; only the grey placeholders underneath are replaced. The
 * shapes roughly follow each screen so the swap does not jump.
 */
export type SkeletonVariant =
  | 'overview'
  | 'board'
  | 'split'
  | 'cards'
  | 'table'
  | 'form'
  | 'form-preview';

export function PageSkeleton({
  title,
  subtitle,
  variant,
}: {
  title: string;
  subtitle?: string;
  variant: SkeletonVariant;
}) {
  return (
    <div data-skeleton aria-busy="true">
      <PageTitle title={title} subtitle={subtitle} />
      <span className="sr-only">Loading {title}</span>
      <Body variant={variant} />
    </div>
  );
}

function Bone({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-control bg-surface-2', className)} />;
}

function CardBones({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn('card space-y-3 p-4', className)}>
      <Bone className="h-4 w-1/3" />
      {Array.from({ length: rows }, (_, i) => (
        <Bone key={i} className={cn('h-9', i % 2 ? 'w-5/6' : 'w-full')} />
      ))}
    </div>
  );
}

function Body({ variant }: { variant: SkeletonVariant }) {
  switch (variant) {
    case 'overview':
      return (
        <div className="space-y-5 p-4 sm:p-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="card space-y-3 p-4">
                <Bone className="h-3.5 w-1/2" />
                <Bone className="h-7 w-2/3" />
                <Bone className="h-3 w-3/4" />
              </div>
            ))}
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="card p-4 lg:col-span-2">
              <Bone className="mb-4 h-4 w-1/4" />
              <Bone className="h-40 w-full" />
            </div>
            <CardBones rows={4} />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <CardBones rows={5} />
            <CardBones rows={3} />
          </div>
        </div>
      );

    case 'board':
      return (
        <div className="p-4 sm:p-6">
          <Bone className="mb-4 h-10 w-full max-w-md" />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => (
              <CardBones key={i} rows={4} />
            ))}
          </div>
        </div>
      );

    case 'split':
      return (
        <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[260px_1fr]">
          <CardBones rows={6} className="h-fit" />
          <CardBones rows={6} />
        </div>
      );

    case 'cards':
      return (
        <div className="space-y-6 p-4 sm:p-6">
          <Bone className="h-10 w-40" />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <CardBones key={i} rows={2} />
            ))}
          </div>
        </div>
      );

    case 'table':
      return (
        <div className="p-4 sm:p-6">
          <Bone className="mb-4 h-10 w-full max-w-md" />
          <CardBones rows={8} />
        </div>
      );

    case 'form':
      return (
        <div className="grid max-w-[1600px] gap-6 p-4 sm:p-6 xl:grid-cols-2">
          <CardBones rows={3} />
          <CardBones rows={3} />
          <CardBones rows={4} className="xl:col-span-2" />
          <CardBones rows={5} />
          <CardBones rows={5} />
        </div>
      );

    case 'form-preview':
      return (
        <div className="p-4 sm:p-6 xl:grid xl:grid-cols-[minmax(0,48rem)_minmax(300px,1fr)] xl:items-start xl:gap-8">
          <div className="max-w-3xl space-y-6">
            <CardBones rows={3} />
            <CardBones rows={4} />
          </div>
          {/* The phone preview beside the form. */}
          <Bone className="mx-auto hidden h-[calc(100dvh-8rem)] min-h-[560px] w-full max-w-[400px] rounded-[3rem] xl:block" />
        </div>
      );
  }
}
