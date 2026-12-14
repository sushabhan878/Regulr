/**
 * Pick a template. Each card is the real template, drawn with this
 * restaurant's own menu, prices and opening hours - not a stock screenshot of
 * somebody else's restaurant.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { TemplateGallery } from '@/components/admin/builder/template-gallery';
import { SitePage } from '@/components/site/site-page';
import { adminPageContext, canEdit } from '@/lib/auth';
import { basicsOf, draftDoc, freshRestaurant, hasDesign, loadSiteData } from '@/lib/data/site';
import { buildTemplateDoc } from '@/lib/site/presets';
import { TEMPLATES } from '@/lib/site/templates';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Website templates' };

export default async function TemplatesPage() {
  const { restaurant, session } = await adminPageContext();
  if (!canEdit(session)) redirect('/admin');

  const fresh = (await freshRestaurant(restaurant.id)) ?? restaurant;
  const existing = hasDesign(fresh) ? draftDoc(fresh) : null;
  const data = await loadSiteData(fresh);
  const basics = basicsOf(fresh);

  return (
    <div className="min-h-dvh bg-[#f6f5f2] text-[#121417]">
      <header className="border-b border-black/10 bg-white/70 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link href={existing ? '/admin/website' : '/admin/profile#website'} className="text-sm font-medium text-black/60 hover:text-black">
            ← {existing ? 'Back to the builder' : 'Back to settings'}
          </Link>
          <span className="text-sm font-semibold">{fresh.name}</span>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 pb-24 pt-12 sm:px-8 sm:pt-16">
        <div className="tpl-intro mb-10 max-w-3xl">
          <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-[#3b82f6]">Website templates</p>
          <h1 className="mt-3 font-serif text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.05] tracking-[-0.02em]">Choose a look. Make it yours.</h1>
          <p className="mt-4 text-[17px] leading-relaxed text-black/65">
            Each template below already shows your real menu, prices and opening hours. Pick one to start -
            then change any word, photo, colour or section in the builder. Nothing goes live until you publish.
          </p>
        </div>
        <TemplateGallery
          current={existing?.template ?? null}
          hasDesign={Boolean(existing)}
          templates={TEMPLATES.map((meta) => ({
            meta,
            preview: <SitePage doc={buildTemplateDoc(meta.id, basics)} data={data} still />,
          }))}
        />
      </main>
    </div>
  );
}
