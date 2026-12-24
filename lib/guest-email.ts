import { brand } from '@/lib/brand';

export const orderSystem = brand.name + ' · Order management system';

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const table = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="table-layout:fixed">';
export const caption = 'font-size:12px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase';

// Inline shapes keep the landing page QR mark visible with remote images disabled.
const square = '<span style="display:inline-block;width:4px;height:4px;border:2px solid #1a0b02;border-radius:1px"></span>';
const mark = `<div aria-hidden="true" style="width:32px;padding:7px 0;background-color:#ff6224;background-image:linear-gradient(140deg,#ffb830,#ff5a1a);border-radius:10px;text-align:center;font-size:0;line-height:0">
${square}<span style="display:inline-block;width:2px"></span>${square}
<div style="height:2px"></div>
${square}<span style="display:inline-block;width:2px"></span><span style="display:inline-block;width:4px;height:4px;border-top:4px solid #1a0b02;border-right:4px solid #1a0b02"></span>
</div>`;

// Keep the inline layout usable even when the client removes the style block.
export function guestEmail(restaurant: string, label: string, content: string, footer: string) {
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<style>
@media only screen and (max-width:480px) {
  .shell {padding:10px 6px !important}
  .section {padding-left:16px !important;padding-right:16px !important}
}
</style></head>
<body style="margin:0;background:#0c0a08;color:#f7f0e6;font:15px/1.5 'DM Sans',Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%">
${table}<tr><td class="shell" align="center" style="padding:28px 10px">
<!--[if mso]><table role="presentation" width="560"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;table-layout:fixed;background:#16120f;color:#f7f0e6;border:1px solid #3a3028;text-align:left;word-wrap:break-word;overflow-wrap:anywhere;border-radius:22px">
<tr><td class="section" bgcolor="#211b16" style="padding:22px 24px;background-image:radial-gradient(ellipse at top right,#48230f,transparent 75%);border-radius:22px 22px 0 0;border-bottom:1px solid #3a3028;color:#f7f0e6">
${table}<tr><td width="42">${mark}</td>
<td style="line-height:1.2"><b style="font-size:19px;letter-spacing:-0.5px">${esc(brand.name)}</b><br>
<span style="font-size:13px;color:#d3c5b7">Order management system</span></td></tr></table>
<div style="margin-top:24px;${caption};color:#ff8f3d"><span style="display:inline-block;width:26px;border-top:1px solid #ff6224;vertical-align:middle"></span>&nbsp; ${esc(label)}</div>
<h1 style="margin:6px 0 0;font:bold 30px/1.12 'Bricolage Grotesque',Arial,sans-serif;letter-spacing:-1px">${esc(restaurant)}</h1>
</td></tr>
${content}
${footer ? `<tr><td class="section" style="padding:16px 24px;border-top:1px solid #3a3028;color:#b0a497;font-size:14px;border-radius:0 0 22px 22px">${footer}</td></tr>` : ''}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
}
