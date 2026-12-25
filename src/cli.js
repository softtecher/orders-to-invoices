#!/usr/bin/env node
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { buildInvoices, money, summarise, summaryCsv } from './invoices.js';
import { invoiceHtml, summaryHtml } from './html.js';

const HELP = `Turn an orders CSV into invoices.

  orders-to-invoices orders.csv [--settings settings.json] [--out invoices]

  --settings  Your company details, tax and currency (JSON)
  --out       Folder for the results. Default: invoices
  --help      Show this text`;

const fileFor = (inv) => `${inv.number.replace(/[^\w.-]+/g, '-')}.html`;

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { settings: { type: 'string' }, out: { type: 'string', default: 'invoices' }, help: { type: 'boolean', short: 'h' } },
  });
  if (values.help || positionals.length !== 1) {
    console.log(HELP);
    if (!values.help) process.exitCode = 1;
    return;
  }
  const settings = values.settings ? JSON.parse(await readFile(values.settings, 'utf8')) : {};
  const invoices = buildInvoices(await readFile(positionals[0], 'utf8'), settings);
  const sum = summarise(invoices);

  await mkdir(values.out, { recursive: true });
  for (const inv of invoices) await writeFile(join(values.out, fileFor(inv)), invoiceHtml(inv, settings));
  await writeFile(join(values.out, 'summary.html'), summaryHtml(invoices, sum, settings, fileFor));
  await writeFile(join(values.out, 'summary.csv'), `\uFEFF${summaryCsv(invoices)}`);

  console.log(`${sum.count} ${sum.count === 1 ? 'invoice' : 'invoices'} saved in ${values.out}`);
  console.log(`Total ${money(sum.total, settings)}, still to collect ${money(sum.unpaid, settings)}`);
}

main().catch((err) => {
  console.error(`Could not make the invoices. ${err.message}`);
  process.exitCode = 1;
});
