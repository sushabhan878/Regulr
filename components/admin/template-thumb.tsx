import type { TemplateMeta } from '@/lib/site/templates';

export function TemplateThumb({ meta }: { meta: TemplateMeta }) {
  const { bg, accent } = meta.swatch;
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-lg border border-black/10" style={{ backgroundColor: bg }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/website-previews/${meta.id}.webp`} alt="" width={500} height={260}
        loading="lazy" className="aspect-[5/2] w-full object-cover" />
      <div className="h-1.5" style={{ backgroundColor: accent }} />
    </div>
  );
}
