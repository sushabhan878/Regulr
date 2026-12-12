'use client';

import { useEffect } from 'react';
import { QrCode } from './qr-code';

/** A4-friendly sheet of table QR codes, 2 columns x 3 rows per page. */
export function QrPrintSheet({
  restaurantName,
  tagline,
  baseUrl,
  tables,
}: {
  restaurantName: string;
  tagline: string | null;
  baseUrl: string;
  tables: { id: string; number: number; label: string | null; qrToken: string }[];
}) {
  const origin =
    baseUrl || (typeof window !== 'undefined' ? window.location.origin : '');

  useEffect(() => {
    // Give the QR images a beat to render before the print dialog opens.
    const t = setTimeout(() => window.print(), 900);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="mx-auto max-w-[820px] p-6 print:p-0">
      <div className="mb-6 flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-lg font-bold">Table QR sheet</h1>
          <p className="text-[14.5px] text-muted">
            {tables.length} code{tables.length === 1 ? '' : 's'}. The print dialog
            opens on its own — choose A4 and “background graphics” off.
          </p>
        </div>
        <button onClick={() => window.print()} className="btn-primary">
          Print
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 print:gap-0">
        {tables.map((table) => (
          <div
            key={table.id}
            className="flex break-inside-avoid flex-col items-center rounded-card border border-dashed border-border p-5 text-center print:border-black/30"
          >
            <p className="text-[16.5px] font-bold">{restaurantName}</p>
            {tagline && (
              <p className="text-[12px] text-muted">{tagline}</p>
            )}

            <div className="my-3 rounded-lg border border-black/10 bg-white p-2">
              <QrCode
                value={`${origin}/?table=${table.qrToken}`}
                size={168}
                alt={`QR for table ${table.number}`}
              />
            </div>

            <p className="text-[24px] font-extrabold leading-none">
              {table.label ?? `Table ${table.number}`}
            </p>
            <p className="mt-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">
              Scan to see the menu &amp; order
            </p>
            <p className="mt-0.5 text-[11px] text-muted">
              No app needed · Pay at the counter
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
