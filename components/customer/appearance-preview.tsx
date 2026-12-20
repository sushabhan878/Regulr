'use client';

import { useEffect, useSyncExternalStore } from 'react';
import {
  PREVIEW_APPLIED,
  PREVIEW_READY,
  readPreview,
  type AppearancePreview,
} from '@/lib/appearance-preview';
import { accentOverride } from '@/lib/theme';

/*
 * The guest app's half of the Appearance preview (see lib/appearance-preview).
 * Outside the dashboard's phone frame none of this does anything: the bridge
 * only listens when the page is framed, and the store stays empty.
 */

let current: AppearancePreview | null = null;
const listeners = new Set<() => void>();

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** The dashboard's unsaved choices, while this page is its preview; else null. */
export function useAppearancePreview(): AppearancePreview | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}

/** Applies the theme and accent the same way the root layout does. */
function applyToDocument(p: AppearancePreview) {
  const root = document.documentElement;
  root.dataset.theme = p.theme;
  // Let the previewed theme show its own light/dark polarity unless toggled.
  delete root.dataset.mode;
  root.style.removeProperty('--c-accent');
  root.style.removeProperty('--c-accent-fg');
  for (const [name, value] of Object.entries(accentOverride(p.accentColor))) {
    root.style.setProperty(name, value);
  }
}

export function AppearancePreviewBridge() {
  useEffect(() => {
    if (window.parent === window) return;

    // Hide the desktop browser scrollbar inside the dashboard's phone preview
    // so the screen looks like a real phone while staying scrollable.
    document.documentElement.classList.add('hide-scrollbar');
    document.body.classList.add('hide-scrollbar');

    const onMessage = (e: MessageEvent) => {
      // Only the page that frames this one. Which pages may frame it at all
      // is settled by the frame-ancestors policy in next.config.ts.
      if (e.source !== window.parent) return;
      const preview = readPreview(e.data);
      if (!preview) return;

      applyToDocument(preview);
      current = preview;
      listeners.forEach((fn) => fn());

      // Let the phone frame repaint its status bar to the new background.
      requestAnimationFrame(() => {
        window.parent.postMessage(
          { type: PREVIEW_APPLIED, background: getComputedStyle(document.body).backgroundColor },
          e.origin,
        );
      });
    };

    window.addEventListener('message', onMessage);
    // Carries nothing, so any parent may hear it; the reply is what is checked.
    window.parent.postMessage({ type: PREVIEW_READY }, '*');
    return () => {
      document.documentElement.classList.remove('hide-scrollbar');
      document.body.classList.remove('hide-scrollbar');
      window.removeEventListener('message', onMessage);
    };
  }, []);

  return null;
}
