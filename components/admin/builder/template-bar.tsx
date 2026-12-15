'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Spinner } from '@/components/ui/spinner';
import { ApiError, api } from '@/lib/admin/client';
import type { TemplateId } from '@/lib/site/templates';
import { cn } from '@/lib/utils';

/** Start the builder from a template, after a word of warning if a design exists. */
export function useStartTemplate(hasDesign: boolean) {
  const router = useRouter();
  const [busy, setBusy] = useState<TemplateId | null>(null);
  async function start(id: TemplateId, name: string) {
    if (hasDesign && !window.confirm(`Start again from ${name}? This replaces the design you are working on. Your live website stays as it is until you publish.`)) return;
    setBusy(id);
    try {
      await api.post('website/start', { template: id });
      router.push('/admin/website');
    } catch (err) {
      window.alert(err instanceof ApiError ? err.message : 'That did not work. Try again.');
      setBusy(null);
    }
  }
  return { busy, start };
}

export function UseTemplateButton({ id, name, hasDesign, className }: { id: TemplateId; name: string; hasDesign: boolean; className?: string }) {
  const { busy, start } = useStartTemplate(hasDesign);
  return (
    <button type="button" disabled={busy !== null} onClick={() => void start(id, name)}
      className={cn('inline-flex items-center justify-center gap-2 rounded-control bg-[#ff6224] px-4 py-2.5 text-sm font-semibold text-[#1a0b02] transition hover:bg-[#ff7a3d] disabled:opacity-60', className)}>
      {busy === id && <Spinner className="h-4 w-4" />}
      Use this template
    </button>
  );
}

/** The bar along the bottom of a full-page template preview. */
export function TemplateBar({ id, name, hasDesign }: { id: TemplateId; name: string; hasDesign: boolean }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 flex justify-center p-4">
      <div className="flex w-full max-w-2xl items-center gap-3 rounded-[16px] bg-[#121417]/95 p-2 pl-4 text-white shadow-[0_20px_60px_-20px_rgba(0,0,0,.6)] backdrop-blur">
        <Link href="/admin/website/templates" className="whitespace-nowrap text-sm text-white/70 hover:text-white" aria-label="All templates">
          ← <span className="hidden sm:inline">All templates</span>
        </Link>
        <span className="mx-auto truncate text-sm font-semibold">{name}<span className="hidden font-normal text-white/55 sm:inline"> · with your menu and hours</span></span>
        <UseTemplateButton id={id} name={name} hasDesign={hasDesign} className="whitespace-nowrap" />
      </div>
    </div>
  );
}
