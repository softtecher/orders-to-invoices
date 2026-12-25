import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { csvCell, parseCsv } from '../src/csv.js';
import { buildInvoices, summarise, summaryCsv } from '../src/invoices.js';
import { invoiceHtml } from '../src/html.js';

const HEAD = 'order,date,customer,item,quantity,price,paid\n';

test('reads quotes, commas, line breaks and a BOM', () => {
  const rows = parseCsv('\uFEFFName,Full Address\r\n"Lee, Ann","12 Road\nTown"\r\n"Say ""hi""",x\r\n\r\n');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].name, 'Lee, Ann');
  assert.equal(rows[0].full_address, '12 Road\nTown');
  assert.equal(rows[1].name, 'Say "hi"');
  assert.throws(() => parseCsv('a\n"open'), /never closed/);
});

test('groups rows into one invoice and adds it up', () => {
  const [a, b] = buildInvoices(`${HEAD}7,2026-12-20,Ann,Cake,2,38,\n7,2026-12-20,Ann,Box,3,18.50,50\n8,2026-12-21,Bo,Cake,1,"1,200.10",`, { taxRate: 0.1, firstNumber: 9 });
  assert.equal(a.number, 'INV-0009');
  assert.deepEqual([a.subtotal, a.tax, a.total, a.balance], [13150, 1315, 14465, 9465]);
  assert.equal(a.due, '2027-01-03');
  assert.equal(b.subtotal, 120010);
});

test('names the row when something is wrong', () => {
  const bad = (row, re) => assert.throws(() => buildInvoices(HEAD + row), re);
  bad('1,2026-02-30,A,X,1,5,', /Row 2: "2026-02-30" is not a date/);
  bad('1,25\/12\/2026,A,X,1,5,', /is not a date/);
  bad('1,2026-12-20,A,X,none,5,', /Row 2: "none" is not a valid quantity/);
  bad('1,2026-12-20,A,X,1,free,', /not a valid price/);
  bad('1,2026-12-20,A,X,1,5,\n1,2026-12-20,B,Y,1,5,', /Row 3: order 1 has two customers/);
  assert.throws(() => buildInvoices('order,date\n1,2026-12-20'), /missing: customer, item, quantity, price/);
});

test('customer text cannot run code in the invoice', () => {
  const [inv] = buildInvoices(`${HEAD}1,2026-12-20,<img src=x onerror=alert(1)>,<script>x</script>,1,5,`);
  const html = invoiceHtml(inv, { color: 'red;}body{display:none' });
  assert.ok(!html.includes('<img') && !html.includes('<script>x'));
  assert.ok(!html.includes('display:none'));
});

test('customer text cannot run a formula in the summary', () => {
  assert.equal(csvCell('=1+1'), "'=1+1");
  assert.equal(csvCell('-12.50'), '-12.50');
  const csv = summaryCsv(buildInvoices(`${HEAD}1,2026-12-20,"=HYPERLINK(""x"")",A,1,5,`));
  assert.match(csv, /"'=HYPERLINK\(""x""\)"/);
});

test('summary matches the invoices', () => {
  const s = summarise(buildInvoices(`${HEAD}1,2026-12-20,A,Cake,2,10,20\n2,2026-12-20,B,Cake,1,10,15`));
  assert.deepEqual([s.total, s.paid, s.unpaid], [3000, 3500, 0]);
  assert.deepEqual(s.items, [{ item: 'Cake', quantity: 3, total: 3000 }]);
});

test('the command writes every file', () => {
  const out = mkdtempSync(join(tmpdir(), 'inv-'));
  const text = execFileSync('node', ['src/cli.js', 'sample/orders.csv', '--settings', 'sample/settings.json', '--out', out], { encoding: 'utf8' });
  assert.match(text, /3 invoices saved/);
  assert.deepEqual(readdirSync(out).sort(), ['INV-0101.html', 'INV-0102.html', 'INV-0103.html', 'summary.csv', 'summary.html']);
  assert.match(readFileSync(join(out, 'INV-0102.html'), 'utf8'), /Paid in full/);
  const bad = join(out, 'bad.csv');
  writeFileSync(bad, 'order\n1');
  assert.equal(spawnSync('node', ['src/cli.js', bad]).status, 1);
});
