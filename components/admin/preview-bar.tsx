import type { TemplateId } from '@/lib/site/templates';
import { Icon } from '@/components/ui/icon';

export function PreviewBar({ template, name, enabled, isCurrent }: {
  template: TemplateId;
  name: string;
  enabled: boolean;
  isCurrent: boolean;
}) {
  const editor = enabled ? '/admin/website' : '/admin/profile#website';
  return (
    <aside className="fixed inset-x-0 bottom-0 z-50 border-t border-black/10 bg-white px-4 py-3 text-zinc-900 shadow-lg">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3">
        <a href={editor} className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <Icon name="x" size={16} /> Close preview
        </a>
        <span className="text-sm text-zinc-600">{name}{isCurrent ? ' · Published template' : ' · Template preview'}</span>
        {enabled && !isCurrent && (
          <a className="ml-auto rounded-full bg-zinc-900 px-4 py-2 text-sm font-semibold text-white" href={`/admin/website?template=${template}`}>
            Edit with this template
          </a>
        )}
      </div>
    </aside>
  );
}
