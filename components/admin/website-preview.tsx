'use client';

import { useEffect, useState } from 'react';
import { SiteTemplate } from '@/components/site/registry';
import type { SiteView } from '@/lib/site/view';

export function WebsitePreview({ initial }: { initial: SiteView }) {
  const [view, setView] = useState(initial);

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin === window.location.origin && event.source === window.parent &&
          event.data?.type === 'restaurant-website-draft') setView(event.data.view);
    }
    window.addEventListener('message', receive);
    window.parent.postMessage('restaurant-website-preview-ready', window.location.origin);
    return () => window.removeEventListener('message', receive);
  }, []);

  return (
    <div onClick={(event) => {
      const anchor = (event.target as Element).closest('a');
      if (anchor && !anchor.getAttribute('href')?.startsWith('#')) event.preventDefault();
    }}>
      <SiteTemplate view={view} />
    </div>
  );
}
