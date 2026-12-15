'use client';

/**
 * The website builder.
 *
 * The page in the middle is the real website (components/site/site-page.tsx)
 * rendered inside an EditContext, so what the owner clicks and types on is
 * exactly what visitors will see. Around it: the Sections / Design / Settings
 * panel, device widths, undo and redo, autosave and Publish.
 *
 * Saving is automatic and goes to a private working copy; nothing is public
 * until Publish. Each save carries the revision it was based on, so two tabs
 * cannot silently overwrite one another.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EditContext, type EditApi, type SectionCommand } from '@/components/site/edit';
import { SitePage } from '@/components/site/site-page';
import { Icon } from '@/components/ui/icon';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { ApiError, api } from '@/lib/admin/client';
import { getAt, newId, setAt, SECTIONS, type Palette, type Problem, type Section, type SectionType, type SiteDoc, type Theme } from '@/lib/site/doc';
import { sectionDefaults } from '@/lib/site/presets';
import type { SiteData } from '@/lib/site/view';
import { cn } from '@/lib/utils';
import { AddSectionDialog, ImagePicker } from './dialogs';
import { DesignPanel, PagePanel, SettingsPanel } from './panels';

type Status = 'saved' | 'pending' | 'saving' | 'error' | 'conflict';
type Device = 'desktop' | 'tablet' | 'mobile';
type Tab = 'page' | 'design' | 'settings';

const DEVICES: { id: Device; label: string; width: number | null }[] = [
  { id: 'desktop', label: 'Desktop', width: null },
  { id: 'tablet', label: 'Tablet', width: 834 },
  { id: 'mobile', label: 'Phone', width: 390 },
];

/** What a new item in each kind of list starts as. */
const NEW_ITEM: Partial<Record<SectionType, Record<string, unknown>>> = {
  features: { icon: 'star', title: 'New highlight', text: 'A short line about it.' },
  reviews: { quote: 'A kind word from a happy guest.', name: 'Guest name', detail: '' },
  stats: { value: '10', label: 'Something worth counting' },
  ticker: { text: 'New word' },
};

const mapSection = (doc: SiteDoc, id: string, fn: (s: Section) => Section): SiteDoc => ({
  ...doc,
  sections: doc.sections.map((s) => (s.id === id ? fn(s) : s)),
});

const move = <T,>(list: T[], from: number, to: number): T[] => {
  const copy = list.slice();
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
};

export function Builder({ initial, data, cover, siteUrl, restaurantName, palettes }: {
  initial: { doc: SiteDoc; revision: string; publishedRevision: string | null };
  data: SiteData;
  cover: string | null;
  siteUrl: string | null;
  restaurantName: string;
  palettes: { name: string; palette: Palette }[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [doc, setDoc] = useState(initial.doc);
  const docRef = useRef(doc);
  const history = useRef({ past: [] as SiteDoc[], future: [] as SiteDoc[], key: '', at: 0 });
  const [, bump] = useState(0);

  const [revision, setRevision] = useState(initial.revision);
  const revRef = useRef(initial.revision);
  const savedRef = useRef<SiteDoc>(initial.doc);
  const [published, setPublished] = useState(initial.publishedRevision);
  const [status, setStatus] = useState<Status>('saved');
  const [publishing, setPublishing] = useState(false);
  const inflight = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const [selected, setSelected] = useState<string | null>(null);
  const [device, setDevice] = useState<Device>('desktop');
  const [tab, setTab] = useState<Tab>('page');
  const [panelOpen, setPanelOpen] = useState(true);
  const [picker, setPicker] = useState<{ sid: string; path: string } | null>(null);
  const [adding, setAdding] = useState<number | null>(null);
  const canvas = useRef<HTMLDivElement>(null);

  /* ------------------------------- editing ------------------------------- */

  /** Every change goes through here: history, then state, then autosave. */
  const change = useCallback((recipe: (d: SiteDoc) => SiteDoc, key?: string) => {
    const prev = docRef.current;
    const next = recipe(prev);
    if (next === prev) return;
    const h = history.current;
    const now = Date.now();
    // Typing into one field is one undo step, not one per letter.
    if (!(key && key === h.key && now - h.at < 1500)) {
      h.past.push(prev);
      if (h.past.length > 100) h.past.shift();
    }
    h.future = [];
    h.key = key ?? '';
    h.at = now;
    docRef.current = next;
    setDoc(next);
  }, []);

  const travel = useCallback((dir: 'undo' | 'redo') => {
    const h = history.current;
    const from = dir === 'undo' ? h.past : h.future;
    const to = dir === 'undo' ? h.future : h.past;
    const target = from.pop();
    if (!target) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    to.push(docRef.current);
    h.key = '';
    docRef.current = target;
    setDoc(target);
    bump((n) => n + 1);
  }, []);

  /* ------------------------------- saving -------------------------------- */

  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    if (inflight.current) await inflight.current;
    if (savedRef.current === docRef.current) return true;
    const sending = docRef.current;
    setStatus('saving');
    const run = api.put<{ data: { revision: string; problems: Problem[]; doc?: SiteDoc } }>('website/draft', { doc: sending, revision: revRef.current })
      .then(({ data: res }) => {
        revRef.current = res.revision;
        setRevision(res.revision);
        savedRef.current = sending;
        if (res.problems.length) {
          toast(res.problems[0].message, 'error');
          if (res.doc && docRef.current === sending) {
            docRef.current = res.doc;
            savedRef.current = res.doc;
            setDoc(res.doc);
          }
        }
        const more = docRef.current !== savedRef.current;
        setStatus(more ? 'pending' : 'saved');
        if (more) timer.current = setTimeout(() => void flush(), 700);
        return true;
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 409) setStatus('conflict');
        else {
          setStatus('error');
          timer.current = setTimeout(() => void flush(), 5000);
        }
        return false;
      })
      .finally(() => { inflight.current = null; });
    inflight.current = run;
    return run;
  }, [toast]);

  useEffect(() => {
    if (doc === savedRef.current) return;
    setStatus((s) => (s === 'conflict' ? s : 'pending'));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 900);
  }, [doc, flush]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (docRef.current !== savedRef.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  /* ------------------------------ shortcuts ------------------------------ */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (!(e.metaKey || e.ctrlKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z') { e.preventDefault(); travel(e.shiftKey ? 'redo' : 'undo'); }
      else if (k === 'y') { e.preventDefault(); travel('redo'); }
      else if (k === 's') { e.preventDefault(); void flush(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flush, travel]);

  /* ------------------------------- sections ------------------------------ */

  const reveal = useCallback((id: string) => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      canvas.current?.querySelector(`[data-sid="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
  }, []);

  const command = useCallback((id: string, cmd: SectionCommand) => {
    if (cmd.kind === 'delete') {
      change((d) => ({ ...d, sections: d.sections.filter((s) => s.id !== id) }));
      setSelected(null);
      toast('Section deleted. Undo brings it back.');
      return;
    }
    if (cmd.kind === 'duplicate') {
      const copy = { ...structuredClone(docRef.current.sections.find((s) => s.id === id)!), id: newId() };
      change((d) => {
        const at = d.sections.findIndex((s) => s.id === id);
        const sections = d.sections.slice();
        sections.splice(at + 1, 0, copy);
        return { ...d, sections };
      });
      setSelected(copy.id);
      reveal(copy.id);
      return;
    }
    if (cmd.kind === 'move') {
      change((d) => {
        const at = d.sections.findIndex((s) => s.id === id);
        const to = at + cmd.dir;
        return to < 0 || to >= d.sections.length ? d : { ...d, sections: move(d.sections, at, to) };
      });
      reveal(id);
      return;
    }
    change((d) => mapSection(d, id, (s) =>
      cmd.kind === 'toggle' ? { ...s, hidden: !s.hidden }
        : cmd.kind === 'variant' ? { ...s, variant: cmd.id }
          : { ...s, tone: cmd.tone }));
  }, [change, reveal, toast]);

  const update = useCallback((sid: string, path: string, value: unknown) => {
    change((d) => (sid === '$doc' ? setAt(d, path, value) : mapSection(d, sid, (s) => ({ ...s, props: setAt(s.props, path, value) }))), `${sid}:${path}`);
  }, [change]);

  const listEdit = useCallback((sid: string, path: string, fn: (items: unknown[]) => unknown[]) => {
    change((d) => mapSection(d, sid, (s) => ({ ...s, props: setAt(s.props, path, fn(Array.isArray(getAt(s.props, path)) ? (getAt(s.props, path) as unknown[]) : [])) })));
  }, [change]);

  const editApi = useMemo<EditApi>(() => ({
    update,
    pickImage: (sid, path) => setPicker({ sid, path }),
    listAdd: (sid, path) => {
      const s = docRef.current.sections.find((x) => x.id === sid);
      if (!s) return;
      const items = getAt(s.props, path);
      const length = Array.isArray(items) ? items.length : 0;
      if (s.type === 'gallery') return setPicker({ sid, path: `${path}.${length}` });
      listEdit(sid, path, (list) => [...list, structuredClone(NEW_ITEM[s.type] ?? {})]);
    },
    listRemove: (sid, path, index) => listEdit(sid, path, (list) => list.filter((_, i) => i !== index)),
    listMove: (sid, path, index, dir) => listEdit(sid, path, (list) =>
      index + dir < 0 || index + dir >= list.length ? list : move(list, index, index + dir)),
    select: setSelected,
    selected,
    command,
    insertAt: setAdding,
    count: doc.sections.length,
  }), [update, listEdit, selected, command, doc.sections.length]);

  function addSection(type: SectionType) {
    const at = adding ?? docRef.current.sections.length;
    const section = sectionDefaults(type, undefined, SECTIONS[type].tone);
    change((d) => {
      const sections = d.sections.slice();
      sections.splice(at, 0, section);
      return { ...d, sections };
    });
    setAdding(null);
    setSelected(section.id);
    setTab('page');
    reveal(section.id);
  }

  /* -------------------------------- photos ------------------------------- */

  const pickerValue = picker
    ? String((picker.sid === '$doc' ? getAt(doc, picker.path) : getAt(doc.sections.find((s) => s.id === picker.sid)?.props, picker.path)) ?? '')
    : '';
  const ownPhotos = useMemo(() => [
    ...(cover ? [{ url: cover, name: 'Your cover photo' }] : []),
    ...data.menu.flatMap((c) => c.items.flatMap((i) => (i.imageUrl ? [{ url: i.imageUrl, name: i.name }] : []))),
  ], [cover, data.menu]);

  function choosePhoto(url: string) {
    if (!picker) return;
    update(picker.sid, picker.path, url);
    setPicker(null);
  }

  function removePhoto() {
    if (!picker) return;
    const m = /^(.*)\.(\d+)$/.exec(picker.path);
    const s = docRef.current.sections.find((x) => x.id === picker.sid);
    if (m && s?.type === 'gallery') listEdit(picker.sid, m[1], (list) => list.filter((_, i) => i !== Number(m[2])));
    else update(picker.sid, picker.path, '');
    setPicker(null);
  }

  /* ------------------------------- publish ------------------------------- */

  async function publish() {
    setPublishing(true);
    try {
      if (!(await flush())) {
        toast('Your latest changes could not be saved, so nothing was published.', 'error');
        return;
      }
      const res = await api.post<{ data: { publishedRevision: string } }>('website/publish', { revision: revRef.current });
      setPublished(res.data.publishedRevision);
      toast('Your website is live.', 'success');
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setStatus('conflict');
      toast(err instanceof ApiError ? err.message : 'Publishing failed. Try again.', 'error');
    } finally {
      setPublishing(false);
    }
  }

  async function discard() {
    if (!window.confirm('Throw away every change since you last published?')) return;
    clearTimeout(timer.current);
    if (inflight.current) await inflight.current;
    try {
      const res = await api.del<{ data: { doc: SiteDoc | null; revision: string } }>('website/draft');
      if (!res.data.doc) {
        router.push('/admin/website/templates');
        return;
      }
      history.current = { past: [], future: [], key: '', at: 0 };
      docRef.current = res.data.doc;
      savedRef.current = res.data.doc;
      revRef.current = res.data.revision;
      setRevision(res.data.revision);
      setDoc(res.data.doc);
      setStatus('saved');
      toast('Back to your live website.');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'That did not work. Try again.', 'error');
    }
  }

  const theme = useCallback((patch: Partial<Theme>, key?: string) =>
    change((d) => ({ ...d, theme: { ...d.theme, ...patch } }), key), [change]);

  /* ------------------------------- the canvas ---------------------------- */

  // Links inside the page are for visitors. In the builder, # links scroll
  // the canvas and everything else stays put.
  function onCanvasClick(e: React.MouseEvent) {
    const anchor = (e.target as Element).closest('a');
    if (anchor) {
      e.preventDefault();
      const href = anchor.getAttribute('href') ?? '';
      if (href.startsWith('#') && href.length > 1) {
        canvas.current?.querySelector(`[id="${href.slice(1)}"]`)?.scrollIntoView({ behavior: 'smooth' });
      }
    }
    if (!(e.target as Element).closest('.rse-frame, .rs-nav, .rs-footer')) setSelected(null);
  }

  const live = published !== null;
  const upToDate = status === 'saved' && revision === published;
  const width = DEVICES.find((d) => d.id === device)!.width;
  const h = history.current;

  const statusLabel = {
    saved: upToDate ? 'Published' : 'Saved · not published yet',
    pending: 'Saving…',
    saving: 'Saving…',
    error: 'Not saved - retrying',
    conflict: 'Changed elsewhere',
  }[status];

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#0f0c0a] text-fg">
      {/* ------------------------------ top bar ------------------------------ */}
      <header className="relative z-20 flex h-14 shrink-0 items-center gap-2 border-b border-white/10 bg-[#16120f] px-3 text-white">
        <Link href="/admin" className="flex items-center gap-1.5 rounded-control px-2 py-1.5 text-sm text-white/75 hover:bg-white/10 hover:text-white">
          <Icon name="arrow-left" size={16} /> <span className="hidden sm:inline">Dashboard</span>
        </Link>
        <span className="hidden h-6 w-px bg-white/15 sm:block" />
        <button type="button" onClick={() => setPanelOpen((o) => !o)} aria-pressed={panelOpen}
          className="rounded-control px-2 py-1.5 text-sm text-white/80 hover:bg-white/10" title="Show or hide the panel">
          <Icon name="list" size={18} />
        </button>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-tight">{doc.brand.name || restaurantName}</p>
          <p className={cn('flex items-center gap-1.5 whitespace-nowrap text-[11.5px] leading-tight',
            status === 'error' || status === 'conflict' ? 'text-red-300' : 'text-white/55')} aria-live="polite">
            {(status === 'saving' || status === 'pending') && <Spinner className="h-3 w-3" />}
            {status === 'saved' && <Icon name="check" size={12} />}
            {statusLabel}
          </p>
        </div>

        <div className="mx-auto hidden items-center gap-0.5 rounded-control bg-white/10 p-0.5 md:flex" role="group" aria-label="Preview width">
          {DEVICES.map((d) => (
            <button key={d.id} type="button" onClick={() => setDevice(d.id)} aria-pressed={device === d.id} title={d.label}
              className={cn('flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-[13px] transition', device === d.id ? 'bg-white text-[#121417]' : 'text-white/75 hover:text-white')}>
              <DeviceIcon id={d.id} /> <span className="hidden lg:inline">{d.label}</span>
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <button type="button" onClick={() => travel('undo')} disabled={!h.past.length} title="Undo (Ctrl+Z)" aria-label="Undo"
            className="rounded-control p-2 text-white/80 hover:bg-white/10 disabled:opacity-30"><UndoIcon /></button>
          <button type="button" onClick={() => travel('redo')} disabled={!h.future.length} title="Redo (Ctrl+Shift+Z)" aria-label="Redo"
            className="rounded-control p-2 text-white/80 hover:bg-white/10 disabled:opacity-30"><UndoIcon flip /></button>
          <a href="/admin/website/preview/draft" target="_blank" rel="noreferrer" onClick={() => void flush()}
            className="ml-1 hidden rounded-control border border-white/20 px-3 py-1.5 text-[13px] font-semibold hover:bg-white/10 sm:inline-flex">Preview</a>
          {live && siteUrl && (
            <a href={siteUrl} target="_blank" rel="noreferrer" className="hidden whitespace-nowrap rounded-control px-2 py-1.5 text-[13px] text-white/75 hover:bg-white/10 hover:text-white xl:inline-flex">View live site</a>
          )}
          <button type="button" onClick={() => void publish()} disabled={publishing || status === 'conflict' || upToDate}
            className="ml-1 inline-flex items-center gap-2 whitespace-nowrap rounded-control bg-[#ff6224] px-4 py-1.5 text-[13.5px] font-semibold text-[#1a0b02] shadow-[0_6px_18px_-6px_rgba(255,98,36,.8)] transition hover:bg-[#ff7a3d] disabled:bg-white/15 disabled:text-white/50 disabled:shadow-none">
            {publishing && <Spinner className="h-3.5 w-3.5" />}
            {upToDate ? 'Live' : 'Publish'}
          </button>
        </div>
      </header>

      {status === 'conflict' && (
        <div role="alert" className="z-10 flex items-center justify-center gap-3 bg-red-600 px-4 py-2 text-sm text-white">
          This website was changed in another tab or by a teammate, so your latest edits were not saved.
          <button type="button" onClick={() => window.location.reload()} className="rounded-control bg-white/20 px-3 py-1 font-semibold hover:bg-white/30">Reload</button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* ------------------------------ panel ------------------------------ */}
        <aside className={cn('z-10 flex w-[320px] shrink-0 flex-col border-r border-border bg-surface transition-[margin] duration-300',
          !panelOpen && '-ml-[320px]', 'max-md:absolute max-md:inset-y-14 max-md:left-0 max-md:shadow-float')}>
          <nav className="grid grid-cols-3 gap-1 border-b border-border p-2" aria-label="Builder panels">
            {([['page', 'Sections', 'list'], ['design', 'Design', 'palette'], ['settings', 'Settings', 'settings']] as const).map(([id, label, icon]) => (
              <button key={id} type="button" onClick={() => setTab(id)} aria-pressed={tab === id}
                className={cn('flex flex-col items-center gap-1 rounded-control py-2 text-[12px] font-semibold transition',
                  tab === id ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-fg')}>
                <Icon name={icon} size={18} /> {label}
              </button>
            ))}
          </nav>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {tab === 'page' && (
              <PagePanel doc={doc} selected={selected}
                onSelect={(id) => { setSelected(id); if (id) reveal(id); }}
                onCommand={command}
                onReorder={(from, to) => change((d) => ({ ...d, sections: move(d.sections, from, to) }))}
                onAdd={setAdding}
                onUpdate={update}
                onPickImage={(sid, path) => setPicker({ sid, path })} />
            )}
            {tab === 'design' && <DesignPanel theme={doc.theme} onTheme={theme} presets={palettes} />}
            {tab === 'settings' && (
              <SettingsPanel doc={doc} restaurantName={restaurantName} logoFallback={data.logoUrl}
                onUpdate={(path, value) => update('$doc', path, value)}
                onPickLogo={() => setPicker({ sid: '$doc', path: 'brand.logo' })}
                onDiscard={() => void discard()}
                canDiscard={live && revision !== published} />
            )}
          </div>
        </aside>

        {/* ------------------------------ canvas ----------------------------- */}
        <div ref={canvas} data-rs-scroll="" onClick={onCanvasClick}
          className={cn('relative min-w-0 flex-1 overflow-y-auto overflow-x-hidden', device !== 'desktop' && 'px-4 py-8')}>
          <div
            className={cn('mx-auto bg-white transition-[max-width] duration-500',
              device === 'desktop' ? 'min-h-full' : 'overflow-hidden rounded-[28px] shadow-[0_30px_80px_-30px_rgba(0,0,0,.45)] ring-1 ring-black/10',
              device === 'mobile' && 'ring-[10px] ring-[#121417]')}
            style={{ maxWidth: width ?? undefined }}
          >
            <EditContext.Provider value={editApi}>
              <SitePage doc={doc} data={data} editing />
            </EditContext.Provider>
          </div>
        </div>
      </div>

      <AddSectionDialog open={adding !== null} onClose={() => setAdding(null)} onAdd={addSection} />
      <ImagePicker open={picker !== null} onClose={() => setPicker(null)} onPick={choosePhoto}
        onRemove={picker && !(picker.sid === '$doc') ? removePhoto : picker?.sid === '$doc' ? () => { update('$doc', 'brand.logo', ''); setPicker(null); } : undefined}
        current={pickerValue} menuPhotos={ownPhotos} />
    </div>
  );
}

function DeviceIcon({ id }: { id: Device }) {
  const shape = id === 'desktop'
    ? <><rect x="3" y="4.5" width="18" height="12" rx="1.5" /><path d="M9 20h6M12 16.5V20" /></>
    : id === 'tablet' ? <rect x="5" y="3" width="14" height="18" rx="2" /> : <rect x="7.5" y="3" width="9" height="18" rx="2" />;
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">{shape}</svg>;
}

function UndoIcon({ flip }: { flip?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </svg>
  );
}
