/** The bill a guest gets by email as soon as their order is placed. */
import type { Email } from '@/lib/email';
import { platformDomain } from '@/lib/hostnames';
import { formatMoney } from '@/lib/money';
import { appTimeZone } from '@/lib/time';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export type BillInput = {
  to: string;
  guestName: string;
  restaurant: {
    name: string;
    address: string | null;
    phone: string | null;
    currency: string;
    taxPercent: number;
  };
  order: {
    id?: string;
    orderNumber: string;
    createdAt: Date;
    subtotal: number;
    discount: number;
    tax: number;
    total: number;
    note: string | null;
    offerTitle: string | null;
    tableLabel: string | null;
    items: { name: string; price: number; quantity: number; note: string | null }[];
  };
  /** When true, threads the updated combined bill into the original bill email. */
  updated?: boolean;
  thread?: { subject: string; messageId: string | null };
  /** The items added in this latest round (shown separately when updated=true). */
  addedItems?: { name: string; price: number; quantity: number; note: string | null }[];
  /** Absolute link to the live order page, when the host is known. */
  orderUrl: string | null;
};

export function billSubject(restaurant: string, number: string) {
  return `Your bill from ${restaurant} · #${number}`;
}

export function billEmail(input: BillInput): Email {
  const { restaurant: r, order: o } = input;
  const money = (minor: number) => formatMoney(minor, r.currency);
  const when = new Intl.DateTimeFormat('en-IN', {
    timeZone: appTimeZone(),
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(o.createdAt);
  const first = input.guestName.trim().split(/\s+/)[0] || 'there';
  const taxLabel = r.taxPercent > 0 ? `Taxes (${r.taxPercent}%)` : 'Taxes';
  const discountLabel = o.offerTitle ? `Offer: ${o.offerTitle}` : 'Discount';

  const subjectBase = input.thread?.subject ?? billSubject(r.name, o.orderNumber);
  const subject = input.updated ? `Re: ${subjectBase}` : subjectBase;
  // Keep a shared reference even if the provider rewrites Message-ID and
  // its retrieval API is unavailable. Each delivery gets its own Message-ID.
  const anchor = o.id ? `<bill-${o.id}@${platformDomain() ?? 'regulr.local'}>` : null;
  const root = input.thread?.messageId ?? anchor;
  const headers: Record<string, string> = {};
  if (anchor) headers.References = anchor;
  if (input.updated && root) {
    headers['In-Reply-To'] = root;
    headers.References = anchor && anchor !== root ? `${anchor} ${root}` : root;
  }
  const intro = input.updated
    ? `We added your new items to your existing bill at ${r.name}. Here is your updated total.`
    : `Thanks for ordering at ${r.name}. Here is your bill.`;

  /* --------------------------------- text --------------------------------- */

  const added = input.updated && input.addedItems?.length ? input.addedItems : [];

  const text = [
    `Hi ${first},`,
    '',
    intro,
    '',
    `Order #${o.orderNumber} · ${when}${o.tableLabel ? ` · ${o.tableLabel}` : ''}`,
    '',
    ...(added.length > 0
      ? [
          'ADDED JUST NOW',
          ...added.flatMap((i) => [
            `+ ${i.quantity} x ${i.name}  ${money(i.price * i.quantity)}`,
            ...(i.note ? [`    Note: ${i.note}`] : []),
          ]),
          '',
          'FULL UPDATED BILL',
        ]
      : []),
    ...o.items.flatMap((i) => [
      `${i.quantity} x ${i.name}  ${money(i.price * i.quantity)}`,
      ...(i.note ? [`    Note: ${i.note}`] : []),
    ]),
    '',
    `Item total  ${money(o.subtotal)}`,
    ...(o.discount > 0 ? [`${discountLabel}  -${money(o.discount)}`] : []),
    ...(o.tax > 0 ? [`${taxLabel}  ${money(o.tax)}`] : []),
    `Total  ${money(o.total)}`,
    '',
    'Pay at the counter or to your server after your meal.',
    ...(o.note ? ['', `Your note: ${o.note}`] : []),
    ...(input.orderUrl ? ['', `Follow your order: ${input.orderUrl}`] : []),
    '',
    [r.name, r.address, r.phone].filter(Boolean).join(' · '),
  ].join('\n');

  /* --------------------------------- html --------------------------------- */

  const row = (label: string, value: string, opts: { strong?: boolean; tone?: string } = {}) =>
    `<tr><td style="padding:4px 0;font-size:14px;color:${opts.tone ?? (opts.strong ? '#111827' : '#6b7280')};${opts.strong ? 'font-weight:700;font-size:16px;' : ''}">${esc(label)}</td>` +
    `<td align="right" style="padding:4px 0;font-size:14px;color:${opts.tone ?? '#111827'};${opts.strong ? 'font-weight:700;font-size:16px;' : ''}white-space:nowrap">${esc(value)}</td></tr>`;

  const itemsHtml = o.items
    .map(
      (i) => `<tr>
<td valign="top" style="padding:10px 0;border-bottom:1px solid #f0f0f3;font-size:14px;color:#111827">
<span style="display:inline-block;min-width:26px;color:#6b7280;font-weight:600">${i.quantity}×</span>${esc(i.name)}
${i.note ? `<div style="padding-left:26px;font-size:12px;color:#6b7280;margin-top:2px">Note: ${esc(i.note)}</div>` : ''}
</td>
<td valign="top" align="right" style="padding:10px 0;border-bottom:1px solid #f0f0f3;font-size:14px;color:#111827;white-space:nowrap">${esc(money(i.price * i.quantity))}</td>
</tr>`,
    )
    .join('');

  const addedHtml =
    added.length > 0
      ? `<tr><td style="padding:14px 28px 6px">
<div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:12px 14px">
<p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:#c2410c">Added just now</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${added
  .map(
    (i) => `<tr>
<td valign="top" style="padding:4px 0;font-size:14px;color:#111827"><span style="display:inline-block;min-width:26px;color:#c2410c;font-weight:700">+${i.quantity}×</span>${esc(i.name)}${i.note ? `<div style="padding-left:26px;font-size:12px;color:#6b7280;margin-top:1px">Note: ${esc(i.note)}</div>` : ''}</td>
<td valign="top" align="right" style="padding:4px 0;font-size:14px;color:#111827;white-space:nowrap">${esc(money(i.price * i.quantity))}</td>
</tr>`,
  )
  .join('')}
</table>
</div>
</td></tr>`
      : '';

  const footer = [r.address, r.phone].filter(Boolean).map((s) => esc(s as string)).join(' · ');

  const html = `<!doctype html>
<html><body style="margin:0;padding:24px 12px;background:#f4f5f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111827">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="padding:28px 28px 20px;border-bottom:1px dashed #e5e7eb">
<p style="margin:0;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#6b7280">${input.updated ? 'Updated bill' : 'Bill'}</p>
<h1 style="margin:4px 0 0;font-size:22px;line-height:1.3">${esc(r.name)}</h1>
<p style="margin:10px 0 0;font-size:14px;line-height:1.6;color:#374151">Hi ${esc(first)}, ${esc(intro)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;background:#f9fafb;border-radius:10px">
<tr><td style="padding:12px 14px;font-size:13px;color:#6b7280">Order<br><b style="color:#111827;font-size:14px">#${esc(o.orderNumber)}</b></td>
<td style="padding:12px 14px;font-size:13px;color:#6b7280">Date<br><b style="color:#111827;font-size:14px">${esc(when)}</b></td>
${o.tableLabel ? `<td style="padding:12px 14px;font-size:13px;color:#6b7280">Table<br><b style="color:#111827;font-size:14px">${esc(o.tableLabel)}</b></td>` : ''}
</tr></table>
</td></tr>
${addedHtml}
<tr><td style="padding:8px 28px 4px">
${added.length > 0 ? `<p style="margin:10px 0 4px;font-size:11px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:#6b7280">Full updated bill · #${esc(o.orderNumber)}</p>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${itemsHtml}</table>
</td></tr>
<tr><td style="padding:12px 28px 24px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${row('Item total', money(o.subtotal))}
${o.discount > 0 ? row(discountLabel, `− ${money(o.discount)}`, { tone: '#15803d' }) : ''}
${o.tax > 0 ? row(taxLabel, money(o.tax)) : ''}
<tr><td colspan="2" style="padding-top:8px;border-top:1px solid #e5e7eb"></td></tr>
${row('Total', money(o.total), { strong: true })}
</table>
<p style="margin:14px 0 0;font-size:13px;line-height:1.6;color:#6b7280">Pay at the counter or to your server after your meal.</p>
${o.note ? `<p style="margin:12px 0 0;padding:10px 12px;background:#f9fafb;border-radius:8px;font-size:13px;color:#374151"><b>Your note:</b> ${esc(o.note)}</p>` : ''}
${input.orderUrl ? `<p style="margin:18px 0 0"><a href="${esc(input.orderUrl)}" style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:999px">Follow your order</a></p>` : ''}
</td></tr>
${footer ? `<tr><td style="padding:16px 28px;background:#f9fafb;font-size:12px;line-height:1.6;color:#6b7280">${footer}</td></tr>` : ''}
</table>
</td></tr></table>
</body></html>`;

  return { to: input.to, subject, text, html, headers };
}
