import { money } from './invoices.js';

export const escapeHtml = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const safeColor = (c) => (/^#[0-9a-f]{3,8}$/i.test(c ?? '') ? c : '#dc300e');

const page = (title, body, color) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#eceef1;color:#15161a;font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.sheet{max-width:800px;margin:32px auto;background:#fff;padding:clamp(24px,7vw,64px);border-top:8px solid ${safeColor(color)}}
header{display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap;margin-bottom:44px}h1{font-size:34px;letter-spacing:-.03em;line-height:1.1;margin:0 0 6px}
.muted{color:#5d6068}.pre{white-space:pre-line}.who{display:flex;justify-content:space-between;flex-wrap:wrap;gap:24px;margin-bottom:36px}
.scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th{text-align:left;font-weight:600;border-bottom:2px solid #15161a}
th,td{padding:11px 14px 11px 0}td{border-bottom:1px solid #e0e2e6}.n{text-align:right;padding-right:0;white-space:nowrap}th.n,td.n{padding-left:14px}
.totals{margin:24px 0 0 auto;width:min(300px,100%)}.totals div{display:flex;justify-content:space-between;padding:5px 0}.big{font-size:21px;font-weight:700;border-top:2px solid #15161a;margin-top:8px;padding-top:12px!important}
a{color:inherit}footer{margin-top:52px}
@media print{body{background:#fff}.sheet{margin:0;max-width:none;padding:0;border:0}@page{margin:18mm}tr{break-inside:avoid}}
</style></head><body><main class="sheet">${body}</main></body></html>
`;

export function invoiceHtml(inv, settings = {}) {
  const e = escapeHtml;
  const m = (v) => e(money(v, settings));
  const lines = inv.lines.map((l) => `<tr><td>${e(l.item)}</td><td class="n">${e(l.quantity)}</td><td class="n">${m(l.price)}</td><td class="n">${m(l.total)}</td></tr>`).join('');
  return page(`${inv.number} ${inv.customer}`, `
<header><div><h1>Invoice</h1><div class="muted">${e(inv.number)}</div></div>
<div><strong>${e(settings.company ?? 'Your company')}</strong><div class="muted pre">${e(settings.address ?? '')}</div><div class="muted">${e(settings.email ?? '')}</div></div></header>
<div class="who"><div><div class="muted">Billed to</div><strong>${e(inv.customer)}</strong><div class="pre">${e(inv.address)}</div><div>${e(inv.email)}</div></div>
<div><div><span class="muted">Order</span> ${e(inv.order)}</div><div><span class="muted">Date</span> ${e(inv.date)}</div><div><span class="muted">Due</span> ${e(inv.due)}</div></div></div>
<div class="scroll"><table><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Price</th><th class="n">Total</th></tr></thead><tbody>${lines}</tbody></table></div>
<div class="totals"><div><span>Subtotal</span><span>${m(inv.subtotal)}</span></div>
${inv.tax ? `<div><span>${e(settings.taxLabel ?? 'Tax')}</span><span>${m(inv.tax)}</span></div>` : ''}
${inv.paid ? `<div><span>Paid</span><span>${m(-inv.paid)}</span></div>` : ''}
<div class="big"><span>${inv.balance > 0 ? 'To pay' : inv.balance < 0 ? 'Credit' : 'Paid in full'}</span><span>${m(Math.abs(inv.balance))}</span></div></div>
${settings.note ? `<footer class="muted pre">${e(settings.note)}</footer>` : ''}`, settings.color);
}

export function summaryHtml(invoices, sum, settings = {}, fileFor = (i) => `${i.number}.html`) {
  const e = escapeHtml;
  const m = (v) => e(money(v, settings));
  return page('Sales summary', `
<header><div><h1>Sales summary</h1><div class="muted">${sum.count} ${sum.count === 1 ? 'invoice' : 'invoices'}</div></div><div class="totals" style="margin-top:0">
<div><span>Total</span><strong>${m(sum.total)}</strong></div><div><span>Paid</span><span>${m(sum.paid)}</span></div><div><span>Still to collect</span><strong>${m(sum.unpaid)}</strong></div></div></header>
<div class="scroll"><table><thead><tr><th>Invoice</th><th>Customer</th><th>Due</th><th class="n">Total</th><th class="n">Balance</th></tr></thead><tbody>
${invoices.map((i) => `<tr><td><a href="${e(encodeURIComponent(fileFor(i)))}">${e(i.number)}</a></td><td>${e(i.customer)}</td><td>${e(i.due)}</td><td class="n">${m(i.total)}</td><td class="n">${m(i.balance)}</td></tr>`).join('')}</tbody></table></div>
<h2 style="margin:44px 0 8px;font-size:20px">What sold</h2><div class="scroll"><table><thead><tr><th>Item</th><th class="n">Quantity</th><th class="n">Before tax</th></tr></thead><tbody>
${sum.items.map((x) => `<tr><td>${e(x.item)}</td><td class="n">${e(x.quantity)}</td><td class="n">${m(x.total)}</td></tr>`).join('')}</tbody></table></div>`, settings.color);
}
