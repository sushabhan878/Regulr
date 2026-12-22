'use client';

import { formatMoney } from '@/lib/money';
import { Spinner } from '@/components/ui/spinner';
import type { Quote } from '@/lib/hooks/use-quote';

export function BillSummary({
  quote,
  loading,
  fallbackSubtotal,
  currency,
}: {
  quote: Quote | null;
  loading: boolean;
  fallbackSubtotal: number;
  currency: string;
}) {
  const subtotal = quote?.subtotal ?? fallbackSubtotal;
  const discount = quote?.discount ?? 0;
  const tax = quote?.tax ?? 0;
  const total = quote?.total ?? fallbackSubtotal;

  return (
    <section
      className="mx-4 mt-6 rounded-card border border-border bg-surface p-4 shadow-card"
      aria-label="Bill"
    >
      <h2 className="mb-2 flex items-center gap-2 text-[15px] font-bold">
        {quote?.billId ? 'Full bill including additions' : 'Bill summary'}
        {loading && <Spinner className="h-3.5 w-3.5" />}
      </h2>

      {!!quote?.billId && <p className="mb-1 text-xs text-muted">Includes {formatMoney(quote.previousSubtotal, currency)} in earlier items before discounts and tax.</p>}
      <Row label={quote?.billId ? 'All items' : 'Item total'} value={formatMoney(subtotal, currency)} />

      {discount > 0 && (
        <Row
          label={quote?.offerTitle ? `Offer: ${quote.offerTitle}` : 'Discount'}
          value={`− ${formatMoney(discount, currency)}`}
          tone="success"
        />
      )}

      {quote && quote.taxPercent > 0 && (
        <Row label={`Taxes (${quote.taxPercent}%)`} value={formatMoney(tax, currency)} />
      )}

      <div className="mt-3 flex items-baseline justify-between border-t border-dashed border-border pt-3">
        <span className="text-[15px] font-bold">To pay</span>
        <span className="text-[19px] font-bold tabular-nums">
          {formatMoney(total, currency)}
        </span>
      </div>

      <p className="mt-1.5 text-[12px] text-muted">
        Pay at the counter or to your server after the meal.
      </p>
    </section>
  );
}

function Row({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'success';
}) {
  return (
    <div className="flex items-baseline justify-between py-1.5 text-[14px]">
      <span className={tone === 'success' ? 'text-success' : 'text-muted'}>
        {label}
      </span>
      <span
        className={`tabular-nums ${tone === 'success' ? 'font-semibold text-success' : ''}`}
      >
        {value}
      </span>
    </div>
  );
}
