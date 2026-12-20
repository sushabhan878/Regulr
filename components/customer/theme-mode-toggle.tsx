'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/icon';

type Mode = 'light' | 'dark';

const STORAGE_KEY = 'regulr-guest-mode';

function themeDefaultMode(): Mode {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.dataset.theme === 'modern_dark' ? 'dark' : 'light';
}

/**
 * Compact light / dark mode toggle for the guest app header.
 * Sets `data-mode="light" | "dark"` on <html>, preserving the restaurant's
 * chosen theme fonts, corner radii and accent colour.
 */
export function ThemeModeToggle() {
  const [mode, setMode] = useState<Mode>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    let initial = themeDefaultMode();
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') initial = saved;
    } catch {
      // Ignore storage errors (private browsing, etc.)
    }
    document.documentElement.dataset.mode = initial;
    setMode(initial);
    setMounted(true);
  }, []);

  function toggle() {
    const next: Mode = mode === 'dark' ? 'light' : 'dark';
    setMode(next);
    document.documentElement.dataset.mode = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }

  const nextLabel = mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={nextLabel}
      title={nextLabel}
      className="tap flex h-9 w-9 shrink-0 items-center justify-center rounded-pill border border-border bg-surface text-muted transition hover:text-fg"
    >
      <Icon name={mounted && mode === 'dark' ? 'sun' : 'moon'} size={16} />
    </button>
  );
}
