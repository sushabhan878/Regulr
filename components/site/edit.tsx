'use client';

/**
 * The editable building blocks of a website section.
 *
 * Every section is written once, with these in place of plain text and <img>.
 * On the public site there is no EditContext, so they render exactly that -
 * plain text and pictures. Inside the builder the same components turn into
 * inline-editable text, photos with a Replace button, list items with their
 * own little toolbar, and a frame around each section with its controls. So
 * what the owner edits is the real page, not a picture of it.
 */
import { createContext, createElement, useContext, useLayoutEffect, useRef } from 'react';
import { ICONS, SECTIONS, TONES, type Section, type Tone } from '@/lib/site/doc';
import { SiteIcon, sized } from './parts';

export type SectionCommand =
  | { kind: 'move'; dir: -1 | 1 }
  | { kind: 'duplicate' }
  | { kind: 'toggle' }
  | { kind: 'delete' }
  | { kind: 'variant'; id: string }
  | { kind: 'tone'; tone: Tone };

export type EditApi = {
  /** `sid` is a section id, or '$doc' for the brand, nav and footer. */
  update(sid: string, path: string, value: unknown): void;
  pickImage(sid: string, path: string): void;
  listAdd(sid: string, path: string): void;
  listRemove(sid: string, path: string, index: number): void;
  listMove(sid: string, path: string, index: number, dir: -1 | 1): void;
  select(sid: string | null): void;
  selected: string | null;
  command(sid: string, command: SectionCommand): void;
  /** Open the Add section dialog for this position. */
  insertAt(index: number): void;
  count: number;
};

export const EditContext = createContext<EditApi | null>(null);
export const useEdit = () => useContext(EditContext);

const cls = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ');

/* ---------------------------------- text ---------------------------------- */

type TxtProps = {
  sid: string;
  path: string;
  value: string;
  as?: keyof React.JSX.IntrinsicElements;
  className?: string;
  /** Allow line breaks; blank lines become paragraphs on the live site. */
  multiline?: boolean;
  placeholder?: string;
  style?: React.CSSProperties;
};

export function Txt({ sid, path, value, as = 'span', className, multiline, placeholder, style }: TxtProps) {
  const edit = useEdit();
  if (edit) return <EditableText {...{ sid, path, value, as, className, multiline, placeholder, style }} edit={edit} />;
  if (!value) return null;
  if (multiline && value.includes('\n\n')) {
    return createElement(as === 'p' ? 'div' : as, { className, style },
      value.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>));
  }
  return createElement(as, { className, style }, value);
}

function EditableText({ sid, path, value, as, className, multiline, placeholder, style, edit }: TxtProps & { edit: EditApi }) {
  const ref = useRef<HTMLElement>(null);

  // The DOM is the source of truth while someone is typing in it: React
  // re-rendering the text would throw the caret back to the start.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el && el.innerText !== value) el.innerText = value;
  }, [value]);

  return createElement(as!, {
    ref,
    className: cls(className, 'rse-text', multiline && 'rse-multiline'),
    style,
    contentEditable: 'plaintext-only',
    suppressContentEditableWarning: true,
    spellCheck: true,
    role: 'textbox',
    'aria-label': placeholder ?? 'Text',
    'aria-multiline': multiline ? true : undefined,
    'data-ph': placeholder ?? 'Type here',
    'data-empty': value ? undefined : 'true',
    onInput: (e: React.FormEvent<HTMLElement>) => {
      const text = e.currentTarget.innerText.replace(/ /g, ' ');
      edit.update(sid, path, text.trim() ? (multiline ? text.replace(/\n+$/, '') : text.replace(/\n/g, ' ')) : '');
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if ((e.key === 'Enter' && !multiline) || e.key === 'Escape') {
        e.preventDefault();
        e.currentTarget.blur();
      }
    },
    onPaste: (e: React.ClipboardEvent<HTMLElement>) => {
      e.preventDefault();
      const text = e.clipboardData.getData('text/plain');
      document.execCommand('insertText', false, multiline ? text : text.replace(/\s*\n\s*/g, ' '));
    },
    // Text inside a button or link: edit it, do not follow it.
    onClick: (e: React.MouseEvent) => e.preventDefault(),
  });
}

/* --------------------------------- images --------------------------------- */

export function Pic({ sid, path, value, className, width = 1600, priority, alt = '', reveal = true }: {
  sid: string;
  path: string;
  value: string;
  className?: string;
  width?: number;
  priority?: boolean;
  alt?: string;
  /** Animate in as it scrolls into view. */
  reveal?: boolean;
}) {
  const edit = useEdit();
  const img = value ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={sized(value, width)} alt={alt} loading={priority ? 'eager' : 'lazy'} decoding="async"
      fetchPriority={priority ? 'high' : 'auto'} />
  ) : <span className="rs-pic-empty" aria-hidden="true" />;

  return (
    <div className={cls('rs-pic', className)} data-r={reveal ? 'img' : undefined}>
      {img}
      {edit && (
        <button type="button" className="rse-pic-btn" onClick={(e) => { e.stopPropagation(); edit.pickImage(sid, path); }}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="m4 17 5-5 4 4 3-3 4 4" /></svg>
          {value ? 'Replace photo' : 'Add photo'}
        </button>
      )}
    </div>
  );
}

/* ---------------------------------- icons --------------------------------- */

/** A highlight's icon. In the builder, clicking it steps to the next one. */
export function IconSwap({ sid, path, value }: { sid: string; path: string; value: string }) {
  const edit = useEdit();
  const icon = (ICONS as readonly string[]).includes(value) ? value : 'star';
  if (!edit) return <SiteIcon name={icon} size={24} />;
  const next = ICONS[(ICONS.indexOf(icon as (typeof ICONS)[number]) + 1) % ICONS.length];
  return (
    <button type="button" className="rse-icon" title="Change icon" aria-label="Change icon"
      onClick={(e) => { e.stopPropagation(); edit.update(sid, path, next); }}>
      <SiteIcon name={icon} size={24} />
    </button>
  );
}

/** A small line icon for the builder's own controls. */
const Glyph = ({ d }: { d: string }) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

/* ---------------------------------- lists --------------------------------- */

/** Move / remove buttons on one item of a list (a highlight, a review ...). */
export function ItemTools({ sid, path, index, count, min = 1 }: { sid: string; path: string; index: number; count: number; min?: number }) {
  const edit = useEdit();
  if (!edit) return null;
  return (
    <span className="rse-item-tools" onClick={(e) => e.stopPropagation()}>
      <button type="button" aria-label="Move earlier" disabled={index === 0} onClick={() => edit.listMove(sid, path, index, -1)}><Glyph d="M15 18l-6-6 6-6" /></button>
      <button type="button" aria-label="Move later" disabled={index === count - 1} onClick={() => edit.listMove(sid, path, index, 1)}><Glyph d="M9 18l6-6-6-6" /></button>
      <button type="button" aria-label="Remove" disabled={count <= min} onClick={() => edit.listRemove(sid, path, index)}><Glyph d="M6 6l12 12M18 6L6 18" /></button>
    </span>
  );
}

export function AddItem({ sid, path, count, max, label, className }: { sid: string; path: string; count: number; max: number; label: string; className?: string }) {
  const edit = useEdit();
  if (!edit || count >= max) return null;
  return (
    <button type="button" className={cls('rse-add-item', className)} onClick={(e) => { e.stopPropagation(); edit.listAdd(sid, path); }}>
      <span aria-hidden="true">+</span> {label}
    </button>
  );
}

/** A note only the builder shows, e.g. "This section is hidden until ...". */
export function EditorNote({ children }: { children: React.ReactNode }) {
  return useEdit() ? <p className="rse-note">{children}</p> : null;
}

/* --------------------------------- section -------------------------------- */

/** The builder's frame around one section: outline, toolbar, add button. */
export function Frame({ section, index, children }: { section: Section; index: number; children: React.ReactNode }) {
  const edit = useEdit();
  if (!edit) return <>{children}</>;
  const spec = SECTIONS[section.type];
  const selected = edit.selected === section.id;
  const run = (command: SectionCommand) => (e: React.MouseEvent) => {
    e.stopPropagation();
    edit.command(section.id, command);
  };

  return (
    <div
      className={cls('rse-frame', selected && 'is-selected', section.hidden && 'is-hidden')}
      data-sid={section.id}
      onClickCapture={() => { if (!selected) edit.select(section.id); }}
    >
      <div className="rse-bar" onClick={(e) => e.stopPropagation()}>
        <span className="rse-bar-label">{spec.label}</span>
        {spec.variants.length > 1 && (
          <select aria-label="Layout" value={section.variant} onChange={(e) => edit.command(section.id, { kind: 'variant', id: e.target.value })}>
            {spec.variants.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
          </select>
        )}
        <select aria-label="Background" value={section.tone} onChange={(e) => edit.command(section.id, { kind: 'tone', tone: e.target.value as Tone })}>
          {TONES.map((t) => <option key={t.id} value={t.id}>{t.label} background</option>)}
        </select>
        <button type="button" title="Move up" aria-label="Move up" disabled={index === 0} onClick={run({ kind: 'move', dir: -1 })}><Glyph d="M12 19V5M5 12l7-7 7 7" /></button>
        <button type="button" title="Move down" aria-label="Move down" disabled={index === edit.count - 1} onClick={run({ kind: 'move', dir: 1 })}><Glyph d="M12 5v14M19 12l-7 7-7-7" /></button>
        <button type="button" title="Duplicate" aria-label="Duplicate" onClick={run({ kind: 'duplicate' })}><Glyph d="M9 9h11v11H9zM5 15H4V4h11v1" /></button>
        <button type="button" title={section.hidden ? 'Show on site' : 'Hide from site'} aria-label={section.hidden ? 'Show on site' : 'Hide from site'} onClick={run({ kind: 'toggle' })}>
          {section.hidden
            ? <Glyph d="M3 3l18 18M10.6 6.1A9.6 9.6 0 0 1 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-2.7 3.3M6.3 7.6C3.9 9.3 2.5 12 2.5 12S6 18 12 18c1.6 0 3-.4 4.3-1" />
            : <Glyph d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />}
        </button>
        <button type="button" title="Delete" aria-label="Delete section" className="rse-danger" onClick={run({ kind: 'delete' })}><Glyph d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></button>
      </div>
      {section.hidden && <span className="rse-hidden-badge">Hidden on your website</span>}
      {children}
      <button type="button" className="rse-insert" onClick={(e) => { e.stopPropagation(); edit.insertAt(index + 1); }}>
        <span aria-hidden="true">+</span> Add section
      </button>
    </div>
  );
}
