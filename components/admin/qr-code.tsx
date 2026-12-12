'use client';

import { useEffect, useState } from 'react';

/**
 * Renders a QR as a PNG data URL. `qrcode` is imported dynamically so it only
 * reaches the browser on the Tables page, never in the guest bundle.
 */
export function useQrDataUrl(value: string, size = 512) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const QR = (await import('qrcode')).default;
      const url = await QR.toDataURL(value, {
        width: size,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#111827ff', light: '#ffffffff' },
      });
      if (!cancelled) setDataUrl(url);
    })().catch(() => setDataUrl(null));
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  return dataUrl;
}

export function QrCode({
  value,
  size = 160,
  className,
  alt = 'QR code',
}: {
  value: string;
  size?: number;
  className?: string;
  alt?: string;
}) {
  const dataUrl = useQrDataUrl(value, size * 2);

  if (!dataUrl) {
    return (
      <span
        className={`skeleton block rounded-control ${className ?? ''}`}
        style={{ width: size, height: size }}
        aria-hidden="true"
      />
    );
  }

  return (
    <img
      src={dataUrl}
      alt={alt}
      width={size}
      height={size}
      className={className}
    />
  );
}

/** Triggers a PNG download of one table's QR. */
export async function downloadQr(value: string, filename: string) {
  const QR = (await import('qrcode')).default;
  const dataUrl = await QR.toDataURL(value, {
    width: 1024,
    margin: 2,
    errorCorrectionLevel: 'M',
  });
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
}
