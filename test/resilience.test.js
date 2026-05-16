import test from 'node:test';
import assert from 'node:assert/strict';
import { createResilientExecutor } from '../src/lib/resilience.js';
import { createSearchService } from '../src/pipeline.js';

test('createResilientExecutor retries once and then succeeds', async () => {
  const delays = [];
  let attempts = 0;
  const executor = createResilientExecutor({
    retries: 1,
    baseDelayMs: 10,
    sleep: async (ms) => {
      delays.push(ms);
    },
  });

  const outcome = await executor.run('key', async ({ attempt, userAgent }) => {
    attempts += 1;
    if (attempt === 0) {
      const error = new Error(`blocked with ${userAgent}`);
      error.retryable = true;
      throw error;
    }
    return ['ok'];
  });

  assert.equal(outcome.ok, true);
  assert.deepEqual(outcome.value, ['ok']);
  assert.equal(attempts, 2);
  assert.deepEqual(delays, [10]);
});

test('searchProducts returns partial results when one adapter fails', async () => {
  const service = createSearchService({
    adapters: [
      {
        name: 'good',
        search: async () => [
          {
            source: 'good',
            title: 'Apple iPhone 15 128GB',
            price: 100,
            image_url: '',
            product_url: 'https://example.com/good',
            features: [],
            currency: 'RUB',
            availability: 'in_stock',
            matched_query: 'iphone 15',
            normalized_query: 'iphone 15',
            relevance_score: 90,
            fetched_at: '2026-01-01T00:00:00.000Z',
            raw_payload: {},
          },
        ],
      },
      {
        name: 'bad',
        search: async () => {
          const error = new Error('blocked');
          error.retryable = false;
          throw error;
        },
      },
    ],
    executor: createResilientExecutor({ retries: 0 }),
    now: () => '2026-05-16T00:00:00.000Z',
  });

  const result = await service.searchProducts('iphone 15');
  assert.equal(result.offers.length, 1);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0].source, 'bad');
  assert.equal(result.source_counts.good, 1);
  assert.equal(result.source_counts.bad, 0);
});

test('searchProducts exposes execution log and cache hits', async () => {
  let calls = 0;
  const service = createSearchService({
    adapters: [
      {
        name: 'cached',
        search: async () => {
          calls += 1;
          return [
            {
              source: 'cached',
              title: 'Apple iPhone 15 128GB',
              price: 100,
              image_url: '',
              product_url: 'https://example.com/cached',
              features: [],
              currency: 'RUB',
              availability: 'in_stock',
              matched_query: 'iphone 15',
              normalized_query: 'iphone 15',
              relevance_score: 90,
              fetched_at: '2026-01-01T00:00:00.000Z',
              raw_payload: {},
            },
          ];
        },
      },
    ],
    executor: createResilientExecutor({ retries: 0 }),
    now: () => '2026-05-16T00:00:00.000Z',
  });

  const first = await service.searchProducts('iphone 15');
  const second = await service.searchProducts('iphone 15');

  assert.equal(calls, 1);
  assert.equal(first.execution_log[0].cache_hit, false);
  assert.equal(second.execution_log[0].cache_hit, true);
  assert.equal(second.execution_log[0].attempts, 0);
});
