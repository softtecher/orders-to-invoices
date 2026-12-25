import { csvCell, parseCsv } from './csv.js';

const REQUIRED = ['order', 'date', 'customer', 'item', 'quantity', 'price'];

const cents = (text, name, line) => {
  const clean = String(text).replace(/[,\s$€£৳]/g, '');
  const n = Number(clean);
  if (clean === '' || !Number.isFinite(n)) throw new Error(`Row ${line}: "${text}" is not a valid ${name}.`);
  return Math.round(n * 100);
};

const checkDate = (text, line) => {
  const time = Date.parse(`${text}T00:00:00Z`);
  // Comparing back catches dates that do not exist, like 2026-02-30.
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== text) {
    throw new Error(`Row ${line}: "${text}" is not a date. Use year-month-day, like 2026-12-25.`);
  }
  return text;
};

/** Group CSV rows into invoices. One order can have many rows. Money is kept in cents. */
export function buildInvoices(csvText, settings = {}) {
  const rows = parseCsv(csvText);
  if (!rows.length) throw new Error('The CSV has no orders.');
  const missing = REQUIRED.filter((c) => !(c in rows[0]));
  if (missing.length) throw new Error(`The CSV is missing: ${missing.join(', ')}.`);

  const orders = new Map();
  for (const r of rows) {
    if (!r.order) throw new Error(`Row ${r.line}: the order number is empty.`);
    const date = checkDate(r.date, r.line);
    const quantity = Number(r.quantity);
    if (r.quantity === '' || !(quantity > 0)) throw new Error(`Row ${r.line}: "${r.quantity}" is not a valid quantity.`);
    const price = cents(r.price, 'price', r.line);

    let inv = orders.get(r.order);
    if (!inv) {
      inv = { order: r.order, date, customer: r.customer, email: r.email ?? '', address: r.address ?? '', lines: [], paid: 0 };
      orders.set(r.order, inv);
    } else if (inv.customer !== r.customer) {
      throw new Error(`Row ${r.line}: order ${r.order} has two customers, "${inv.customer}" and "${r.customer}".`);
    }
    inv.lines.push({ item: r.item, quantity, price, total: Math.round(quantity * price) });
    if (r.paid) inv.paid += cents(r.paid, 'paid amount', r.line);
  }

  const start = settings.firstNumber ?? 1;
  const dueDays = settings.dueDays ?? 14;
  return [...orders.values()].map((inv, i) => {
    const subtotal = inv.lines.reduce((s, l) => s + l.total, 0);
    const tax = Math.round(subtotal * (settings.taxRate ?? 0));
    const total = subtotal + tax;
    const due = new Date(`${inv.date}T00:00:00Z`);
    due.setUTCDate(due.getUTCDate() + dueDays);
    return {
      ...inv,
      number: `${settings.prefix ?? 'INV-'}${String(start + i).padStart(4, '0')}`,
      due: due.toISOString().slice(0, 10),
      subtotal, tax, total,
      balance: total - inv.paid,
    };
  });
}

export function money(amount, settings = {}) {
  return new Intl.NumberFormat(settings.locale ?? 'en-US', { style: 'currency', currency: settings.currency ?? 'USD' }).format(amount / 100);
}

export function summarise(invoices) {
  const items = new Map();
  for (const l of invoices.flatMap((i) => i.lines)) {
    const x = items.get(l.item) ?? { item: l.item, quantity: 0, total: 0 };
    x.quantity += l.quantity;
    x.total += l.total;
    items.set(l.item, x);
  }
  const add = (key) => invoices.reduce((s, i) => s + i[key], 0);
  return {
    count: invoices.length, total: add('total'), tax: add('tax'), paid: add('paid'),
    unpaid: invoices.reduce((s, i) => s + Math.max(0, i.balance), 0),
    items: [...items.values()].sort((a, b) => b.total - a.total),
  };
}

export function summaryCsv(invoices) {
  const f = (c) => (c / 100).toFixed(2);
  return [['invoice', 'order', 'date', 'due', 'customer', 'subtotal', 'tax', 'total', 'paid', 'balance'],
    ...invoices.map((i) => [i.number, i.order, i.date, i.due, i.customer, f(i.subtotal), f(i.tax), f(i.total), f(i.paid), f(i.balance)]),
  ].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
