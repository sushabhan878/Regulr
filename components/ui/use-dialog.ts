'use client';

import { useEffect, useRef } from 'react';

/**
 * The keyboard and focus behaviour a dialog owes its user.
 *
 * There were two dialogs here with two different answers. `Sheet` locked body
 * scroll and moved focus into itself; `Modal` - the one behind every editor in
 * the dashboard - did neither, so opening it left focus on the button
 * underneath the overlay. Reaching the form meant tabbing through the whole
 * page behind it, Tab walked straight back out of the dialog, and closing it
 * dropped focus at the top of the document rather than returning it to where
 * the person had been working. Keyboard and screen-reader users got the worst
 * of it, but the scrolling page behind an open editor was visible to everyone.
 *
 * Both now call this, so there is one answer and it is the same answer.
 *
 * Focus goes to the panel rather than to its first field on purpose: landing
 * on a text input would open the on-screen keyboard every time a sheet opened
 * on a phone, which is worse than a short Tab away.
 */

/** What counts as somewhere focus can land. */
const FOCUSABLE = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const focusableIn = (panel: HTMLElement): HTMLElement[] =>
  Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    // offsetParent is null for anything display:none, so a collapsed section's
    // fields are not somewhere Tab should stop.
    (el) => !el.hasAttribute('disabled') && el.offsetParent !== null,
  );

export function useDialog(open: boolean, onClose: () => void) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const panel = panelRef.current;
    // Whatever opened the dialog, so it can be handed focus back afterwards.
    const opener = document.activeElement as HTMLElement | null;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panel) return;

      const stops = focusableIn(panel);
      if (stops.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = stops[0];
      const last = stops[stops.length - 1];
      const active = document.activeElement;

      // Wrap at both ends, and treat the panel itself as "before the first"
      // so Shift+Tab from the panel reaches the last control rather than
      // leaving for the page behind.
      if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      }
    };

    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (panel && !panel.contains(document.activeElement)) {
      panel.focus();
    }

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      // A no-op if the opener has since been removed from the page, which is
      // what happens when the dialog's own Delete button closed it.
      opener?.focus?.();
    };
  }, [open]);

  return panelRef;
}
