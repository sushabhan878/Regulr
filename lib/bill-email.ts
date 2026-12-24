/** The bill a guest gets by email as soon as their order is placed. */
import type { Email } from '@/lib/email';
import { platformDomain } from '@/lib/hostnames';
import { formatMoney } from '@/lib/money';
import { appTimeZone } from '@/lib/time';

import { esc, orderSystem, guestEmail, table, caption } from './guest-email';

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
    '',
    orderSystem,
  ].join('\n');

  /* --------------------------------- html --------------------------------- */

  const detail = (label: string, value: string) =>
    `<tr><td width="64" valign="top" style="padding:2px 0;color:#b0a497">${label}</td>
<td style="padding:2px 0;font-weight:600">${esc(value)}</td></tr>`;

  const row = (label: string, value: string, color = '#f7f0e6') =>
    `<tr style="color:${color}"><td style="padding:4px 0">${esc(label)}</td>
<td align="right" valign="top" style="padding:4px 0 4px 8px;white-space:nowrap">${esc(value)}</td></tr>`;

  // Let prices size their own column and wrap long descriptions in the space left.
  const lines = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="overflow-wrap:anywhere">';
  const items = (list: typeof o.items) => lines + list.map((i) => `<tr>
<td valign="top" style="padding:10px 0;border-bottom:1px solid #3a3028">
<b style="color:#ff8f3d">${i.quantity}×</b> ${esc(i.name)}
${i.note ? `<div style="font-size:14px;color:#b0a497;margin-top:2px">Note: ${esc(i.note)}</div>` : ''}
</td>
<td align="right" valign="top" style="padding:10px 0 10px 8px;border-bottom:1px solid #3a3028;white-space:nowrap">${esc(money(i.price * i.quantity))}</td>
</tr>`).join('') + '</table>';

  const footer = [r.address, r.phone].filter(Boolean).map((s) => esc(s as string)).join('<br>');
  const html = guestEmail(
    r.name,
    input.updated ? 'Updated bill' : 'Your bill',
    `<tr><td class="section" style="padding:20px 24px;border-bottom:1px dashed #514237">
<p style="margin:0 0 14px">Hi ${esc(first)}, ${input.updated ? 'we’ve added your new items to the bill below.' : 'thanks for your order!'}</p>
${table}
${detail('Order', '#' + o.orderNumber)}
${detail('Date', when)}
${o.tableLabel ? detail('Table', o.tableLabel) : ''}
</table>
</td></tr>
<tr><td class="section" style="padding:20px 24px 24px">
${added.length ? `<div style="margin-bottom:20px;padding:12px;background:#211b16;border-radius:10px">
<div style="${caption};color:#ffb830">Added just now</div>${items(added)}</div>` : ''}
<div style="${caption};color:#b0a497">${added.length ? 'Full updated bill' : 'Your items'}</div>
${items(o.items)}
<div style="padding:10px 0">
${lines}
${row('Item total', money(o.subtotal))}
${o.discount > 0 ? row(discountLabel, '− ' + money(o.discount), '#7ee081') : ''}
${o.tax > 0 ? row(taxLabel, money(o.tax)) : ''}
</table>
</div>
<div style="padding:10px 12px;background:#3a1d0e;border-radius:10px;font-size:19px;font-weight:bold">
${lines}${row('Total', money(o.total), '#ffb830')}</table>
</div>
${o.note ? `<p style="margin:16px 0 0"><b>Your note:</b> ${esc(o.note)}</p>` : ''}
<p style="margin:16px 0 0;font-size:14px;color:#b0a497">Pay at the counter or to your server after your meal.</p>
${input.orderUrl ? `<div style="margin-top:18px;background-color:#ff6224;background-image:linear-gradient(180deg,#ff8a45,#ff5a1a);border-radius:999px;box-shadow:0 10px 32px -12px #ff6224;text-align:center"><a href="${esc(input.orderUrl)}" style="display:block;color:#1a0b02;font-weight:bold;text-decoration:none;line-height:48px">Follow your order</a></div>` : ''}
</td></tr>`,
    footer,
  );

  return { to: input.to, subject, text, html, headers };
}
