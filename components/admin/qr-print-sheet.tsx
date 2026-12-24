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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 print:grid-cols-2 print:gap-0">
        {tables.map((table) => (
          <div
            key={table.id}
            className="flex break-inside-avoid flex-col items-center rounded-card border border-dashed bg-white text-center"
            style={{ color: '#1a120c', borderColor: '#bcafa4', padding: '14px 12px', overflowWrap: 'anywhere', colorScheme: 'light' }}
          >
            <p style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.2 }}>{restaurantName}</p>
            {tagline && (
              <p style={{ fontSize: 12, color: '#594639' }}>{tagline}</p>
            )}

            <div style={{ margin: '2px 0 10px' }}>
              <QrCode
                value={`${origin}/?table=${table.qrToken}`}
                size={168}
                table={table}
              />
            </div>

            <p style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#ad3605' }}>
              Scan to see the menu &amp; order
            </p>
            <p style={{ fontSize: 12, color: '#473a31' }}>
              No app needed · Pay at the counter
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
