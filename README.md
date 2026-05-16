# TenderHack SPB Backend

Backend-only demo for marketplace search.

## What it does

- Normalizes search queries
- Queries four sources: Wildberries, Ozon, Yandex Market, and a dynamic fallback source
- Deduplicates offers
- Builds a simple price summary
- Exposes per-source counts in the result payload and CLI output
- Keeps partial results when a source fails
- Falls back to deterministic fixtures when live fetches are blocked

## Run

```bash
node src/cli.js "айфон 15"
npm run demo
npm run demo:json
```

## CLI flags

- `--json` - print raw JSON
- `--verbose` - print per-source execution details
- `--limit N` - limit the number of offers in the result
- `--out file` - write JSON output to a file
- `--sources a,b` - restrict search to specific sources
- `Per source` in CLI output shows the offers that survived dedupe and any `--limit`

## Examples

```bash
node src/cli.js "айфон 15" --limit 3 --verbose
node src/cli.js "ноутбук asus" --json --sources wildberries,ozon
node src/cli.js "наушники" --out result.json
```

## Tests

```bash
node --test
```

## Notes

- Live marketplace pages may be blocked or captcha-gated in this environment.
- In that case the CLI still returns fallback results instead of failing the whole search.
