import test from 'node:test';
import assert from 'node:assert/strict';
import { extractJsonLdProducts, extractNextDataProducts, fetchAndParseOffers, isBlockedResponse } from '../src/lib/product-pages.js';
import { buildAdapters } from '../src/catalog.js';
import { normalizeQuery } from '../src/lib/query.js';

const sampleHtml = `
<html>
  <head>
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "item": {
            "@type": "Product",
            "name": "Demo Phone",
            "image": "https://example.com/demo.jpg",
            "url": "https://example.com/demo",
            "additionalProperty": [{"name":"color","value":"black"}],
            "offers": {
              "@type": "Offer",
              "price": "12345",
              "priceCurrency": "RUB",
              "availability": "https://schema.org/InStock"
            }
          }
        }
      ]
    }
    </script>
  </head>
</html>`;

const nextDataHtml = `
<html>
  <head>
    <script id="__NEXT_DATA__" type="application/json">
    {
      "props": {
        "pageProps": {
          "product": {
            "title": "Next Phone",
            "image": "https://example.com/next.jpg",
            "url": "https://example.com/next",
            "price": 22222,
            "offers": {
              "price": 22222,
              "priceCurrency": "RUB"
            }
          }
        }
      }
    }
    </script>
  </head>
</html>`;

test('extractJsonLdProducts parses product listings from HTML', () => {
  const products = extractJsonLdProducts(sampleHtml);
  assert.equal(products.length, 1);
  assert.equal(products[0].name, 'Demo Phone');
});

test('isBlockedResponse detects common blocking signals', () => {
  assert.equal(isBlockedResponse(403, '<html></html>'), true);
  assert.equal(isBlockedResponse(200, '<html><body>Похоже, вы используете VPN</body></html>'), true);
  assert.equal(isBlockedResponse(200, '<html><body>ok</body></html>'), false);
});

test('extractNextDataProducts parses product data from Next.js payloads', () => {
  const products = extractNextDataProducts(nextDataHtml);
  assert.equal(products.length, 1);
  assert.equal(products[0].title, 'Next Phone');
});

test('live adapters use parsed HTML when available', async () => {
  const fetchImpl = async () => ({
    ok: true,
    status: 200,
    url: 'https://example.com/live',
    text: async () => sampleHtml,
  });

  const ozon = buildAdapters({ fetchImpl }).find((adapter) => adapter.name === 'ozon');
  const result = await ozon.search(normalizeQuery('demo phone'));

  assert.equal(result[0].title, 'Demo Phone');
  assert.equal(result[0].raw_payload.retrieval_mode, 'live');
});

test('live adapters fall back to fixtures when blocked', async () => {
  const fetchImpl = async () => ({
    ok: false,
    status: 403,
    url: 'https://blocked.example',
    text: async () => '<html><title>Access denied</title></html>',
  });

  const [wildberries] = buildAdapters({ fetchImpl, wbApiToken: 'test-token' });
  const result = await wildberries.search(normalizeQuery('iphone 15'));

  assert.ok(result.some((offer) => offer.title.includes('iPhone 15')));
  assert.equal(result[0].raw_payload.retrieval_mode, 'fallback');
});

test('live adapters fall back to fixtures when HTML is empty or unparsable', async () => {
  const fetchImpl = async () => ({
    ok: true,
    status: 200,
    url: 'https://example.com/empty',
    text: async () => '<html><body><main>no products here</main></body></html>',
  });

  const ozon = buildAdapters({ fetchImpl }).find((adapter) => adapter.name === 'ozon');
  const result = await ozon.search(normalizeQuery('iphone 15'));

  assert.ok(result.length > 0);
  assert.equal(result[0].raw_payload.retrieval_mode, 'fallback');
  assert.equal(Array.isArray(result[0].raw_payload.live_attempts), true);
  assert.equal(result[0].raw_payload.live_attempts[0].status, 200);
});

test('fetchAndParseOffers records network errors as blocked attempts', async () => {
  const result = await fetchAndParseOffers({
    source: 'wildberries',
    normalizedQuery: normalizeQuery('iphone 15'),
    urls: ['https://example.com/error'],
    fetchImpl: async () => {
      const error = new TypeError('fetch failed');
      error.cause = new Error('redirect count exceeded');
      throw error;
    },
  });

  assert.equal(result.liveHit, false);
  assert.equal(result.offers.length, 0);
  assert.equal(result.attempts.length, 1);
  assert.equal(result.attempts[0].status, 0);
  assert.equal(result.attempts[0].blocked, true);
  assert.equal(result.attempts[0].error_name, 'TypeError');
  assert.equal(result.attempts[0].error_message, 'fetch failed');
  assert.equal(result.attempts[0].error_cause, 'redirect count exceeded');
});

test('live adapters use __NEXT_DATA__ when ld+json is absent', async () => {
  const fetchImpl = async () => ({
    ok: true,
    status: 200,
    url: 'https://example.com/next',
    text: async () => nextDataHtml,
  });

  const ozon = buildAdapters({ fetchImpl }).find((adapter) => adapter.name === 'ozon');
  const result = await ozon.search(normalizeQuery('next phone'));

  assert.equal(result[0].title, 'Next Phone');
  assert.equal(result[0].raw_payload.retrieval_mode, 'live');
});

test('dynamic adapter can parse __NEXT_DATA__ live payloads', async () => {
  const fetchImpl = async () => ({
    ok: true,
    status: 200,
    url: 'https://example.com/dynamic-next',
    text: async () => nextDataHtml,
  });

  const dynamic = buildAdapters({ fetchImpl }).find((adapter) => adapter.name === 'dynamic');
  const result = await dynamic.search(normalizeQuery('next phone'));

  assert.equal(result[0].title, 'Next Phone');
  assert.equal(result[0].raw_payload.candidate, 'market-runet');
  assert.equal(result[0].raw_payload.retrieval_mode, 'live');
});
