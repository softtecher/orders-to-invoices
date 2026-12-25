# Orders to invoices

Export your orders as a CSV, run one command, and get a clean invoice for every order plus a sales summary.

![An invoice made by the tool](preview.png)

- One order with many items becomes one invoice
- Tax, part payments, due dates and your own invoice numbers
- A summary page showing what sold and what is still to collect
- Everything stays on your computer. No account, no upload
- No dependencies

## Try it

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
git clone https://github.com/softtecher/orders-to-invoices.git
cd orders-to-invoices
npm run sample
```

Open `sample-output/summary.html` in your browser. To get a PDF, open an invoice and choose Print, then Save as PDF.

## Use your own orders

```bash
node src/cli.js orders.csv --settings settings.json --out invoices
```

Your CSV needs these columns. Extra columns are ignored.

| Column | Example |
|---|---|
| `order` | `1001` (repeat it for each item in the same order) |
| `date` | `2026-12-25` |
| `customer` | `Sample Bakery` |
| `item` | `Birthday cake` |
| `quantity` | `2` |
| `price` | `38.00` for one unit |
| `email`, `address`, `paid` | Optional |

If a row has a problem, the tool stops and tells you which row, so a wrong invoice is never made quietly.

## Settings

| Setting | Meaning | Default |
|---|---|---|
| `company`, `address`, `email` | Shown at the top of the invoice | |
| `currency`, `locale` | How money is shown | `USD`, `en-US` |
| `taxRate`, `taxLabel` | `0.1` is 10% | `0`, `Tax` |
| `prefix`, `firstNumber` | Invoice numbers, like `INV-0101` | `INV-`, `1` |
| `dueDays` | Days until payment is due | `14` |
| `color`, `note` | Top line colour, and a message at the bottom | |

Numbers start again from `firstNumber` on every run, so change it before each new batch.

## Tests

```bash
npm test
```

## Want this to run by itself?

[SoftTecher](https://softtecher.com) connects shops, sheets, invoices and messages so the work happens without copying and pasting. Write to info@softtecher.com.

## License

[MIT](LICENSE)
