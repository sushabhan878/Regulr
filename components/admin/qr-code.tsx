'use client';

import { useEffect, useState } from 'react';

type TableIdentity = { label: string | null; number: number };

export function tableCaption(table: TableIdentity) {
  return table.label?.trim() || `Table ${table.number}`;
}

// Keep the entire four-module quiet zone clear, including above the caption.
async function renderQr(value: string, size: number, caption: string) {
  const QR = (await import('qrcode')).default;
  const code = await QR.toCanvas(value, {
    width: size,
    margin: 4,
    errorCorrectionLevel: 'M',
    color: { dark: '#000000ff', light: '#ffffffff' },
  });
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = '800 ' + Math.round(size * (caption.length > 14 ? 0.092 : 0.135)) + 'px Arial, sans-serif';
  const textWidth = size * 0.88;
  ctx.font = font;
  const lines: string[] = [];
  let line = '';
  const characters = typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter().segment(caption), (part) => part.segment)
    : Array.from(caption);
  for (const segment of characters) {
    if (line && ctx.measureText(line + segment).width > textWidth) {
      const space = line.lastIndexOf(' ');
      const split = space > 0 && segment !== ' ' ? space : line.length;
      lines.push(line.slice(0, split));
      line = line.slice(split).trimStart();
    }
    line = (line + segment).trimStart();
  }
  if (line) lines.push(line);

  const lineHeight = size * (caption.length > 14 ? 0.115 : 0.16);
  const padding = size * 0.04;
  const badgeHeight = lines.length * lineHeight + 2 * padding;
  canvas.width = size;
  canvas.height = Math.ceil(size + badgeHeight);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, size, canvas.height);
  ctx.drawImage(code, 0, 0);
  // Include the highlight in the PNG so it survives printing with backgrounds off.
  const accent = ctx.createLinearGradient(0, size, size, canvas.height);
  accent.addColorStop(0, '#ffb830');
  accent.addColorStop(1, '#ff5a1a');
  ctx.fillStyle = accent;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(0, size, size, badgeHeight, size * 0.065);
  else ctx.rect(0, size, size, badgeHeight);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = font;
  ctx.textAlign = 'center';
  lines.forEach((text, i) => {
    ctx.fillText(text, size / 2, size + padding + (i + 0.78) * lineHeight, textWidth);
  });
  return canvas.toDataURL();
}

function useQrDataUrl(value: string, size: number, caption: string) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setDataUrl(null);
    renderQr(value, size, caption).then((url) => {
      if (!cancelled) setDataUrl(url);
    }).catch(() => {
      if (!cancelled) setDataUrl(null);
    });
    return () => {
      cancelled = true;
    };
  }, [value, size, caption]);

  return dataUrl;
}

export function QrCode({
  value,
  size = 160,
  className,
  table,
}: {
  value: string;
  size?: number;
  className?: string;
  table: TableIdentity;
}) {
  const caption = tableCaption(table);
  const dataUrl = useQrDataUrl(value, size * 3, caption);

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
      alt={`QR for ${caption}`}
      width={size}
      className={className}
    />
  );
}

/** Triggers a PNG download of one table's QR. */
export async function downloadQr(value: string, table: TableIdentity) {
  const dataUrl = await renderQr(value, 1024, tableCaption(table));
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `table-${table.number}-qr.png`;
  a.click();
}
