import { scoreOffer } from './lib/query.js';
import { fetchAndParseOffers } from './lib/product-pages.js';
import { fetchWildberriesOffers } from './lib/wildberries-api.js';

const wbItems = [
  {
    title: 'Apple iPhone 15 128GB Black',
    price: 79990,
    image_url: 'https://example.com/wb-iphone15.jpg',
    product_url: 'https://wildberries.ru/catalog/iphone-15',
    features: ['128 GB', 'Black', 'OLED'],
    currency: 'RUB',
    availability: 'in_stock',
  },
  {
    title: 'Samsung Galaxy S24 256GB',
    price: 92990,
    image_url: 'https://example.com/wb-s24.jpg',
    product_url: 'https://wildberries.ru/catalog/galaxy-s24',
    features: ['256 GB', 'Silver'],
    currency: 'RUB',
    availability: 'in_stock',
  },
  {
    title: 'Kitchen Blender Pro 1200W',
    price: 6990,
    image_url: 'https://example.com/wb-blender.jpg',
    product_url: 'https://wildberries.ru/catalog/blender',
    features: ['1200W', '5 speeds'],
    currency: 'RUB',
    availability: 'in_stock',
  },
];

const ozonItems = [
  {
    title: 'iPhone 15 128 GB Apple',
    price: 80990,
    image_url: 'https://example.com/ozon-iphone15.jpg',
    product_url: 'https://ozon.ru/product/iphone-15',
    features: ['128 GB', 'Black'],
    currency: 'RUB',
    availability: 'in_stock',
  },
  {
    title: 'Samsung Galaxy S24 256 GB',
    price: 91990,
    image_url: 'https://example.com/ozon-s24.jpg',
    product_url: 'https://ozon.ru/product/galaxy-s24',
    features: ['256 GB', 'Silver'],
    currency: 'RUB',
    availability: 'in_stock',
  },
  {
    title: 'Hand Blender 1200W Kitchen',
    price: 6490,
    image_url: 'https://example.com/ozon-blender.jpg',
    product_url: 'https://ozon.ru/product/blender',
    features: ['1200W', '5 speeds'],
    currency: 'RUB',
    availability: 'in_stock',
  },
];

const yandexItems = [
  {
    title: 'Apple iPhone 15 128GB смартфон',
    price: 78990,
    image_url: 'https://example.com/ym-iphone15.jpg',
    product_url: 'https://market.yandex.ru/product/iphone-15',
    features: ['128 GB', 'Black', 'A16'],
    currency: 'RUB',
    availability: 'in_stock',
  },
  {
    title: 'Samsung Galaxy S24 смартфон 256GB',
    price: 93990,
    image_url: 'https://example.com/ym-s24.jpg',
    product_url: 'https://market.yandex.ru/product/galaxy-s24',
    features: ['256 GB', 'Silver', 'AMOLED'],
    currency: 'RUB',
    availability: 'in_stock',
  },
  {
    title: 'Blender 1200W for Kitchen',
    price: 7190,
    image_url: 'https://example.com/ym-blender.jpg',
    product_url: 'https://market.yandex.ru/product/blender',
    features: ['1200W', 'Stainless steel'],
    currency: 'RUB',
    availability: 'in_stock',
  },
];

const dynamicCandidates = [
  {
    name: 'market-runet',
    urls: (query) => [
      `https://www.dns-shop.ru/search/?q=${encodeURIComponent(query)}`,
      `https://www.citilink.ru/search/?text=${encodeURIComponent(query)}`,
    ],
    items: [
      {
        title: 'Apple iPhone 15 128 GB',
        price: 79590,
        image_url: 'https://example.com/runet-iphone15.jpg',
        product_url: 'https://market-runet.example/iphone-15',
        features: ['128 GB', 'Black'],
        currency: 'RUB',
        availability: 'in_stock',
      },
      {
        title: 'Kitchen Blender Pro 1200W',
        price: 6790,
        image_url: 'https://example.com/runet-blender.jpg',
        product_url: 'https://market-runet.example/blender',
        features: ['1200W', '5 speeds'],
        currency: 'RUB',
        availability: 'in_stock',
      },
    ],
  },
  {
    name: 'shopline-rf',
    urls: (query) => [
      `https://www.megamarket.ru/catalog/search?query=${encodeURIComponent(query)}`,
      `https://www.ozon.ru/search/?text=${encodeURIComponent(query)}`,
    ],
    items: [
      {
        title: 'iPhone 15 128GB Apple',
        price: 80790,
        image_url: 'https://example.com/shopline-iphone15.jpg',
        product_url: 'https://shopline-rf.example/iphone-15',
        features: ['128 GB', 'Black'],
        currency: 'RUB',
        availability: 'in_stock',
      },
      {
        title: 'Samsung Galaxy S24 256GB',
        price: 92590,
        image_url: 'https://example.com/shopline-s24.jpg',
        product_url: 'https://shopline-rf.example/galaxy-s24',
        features: ['256 GB', 'Silver'],
        currency: 'RUB',
        availability: 'in_stock',
      },
    ],
  },
];

function toOffer(source, item, normalizedQuery, retrievalMode = 'fallback', sourceUrl = item.product_url) {
  const relevance_score = scoreOffer(normalizedQuery.tokens, item);
  return {
    source,
    title: item.title,
    price: item.price,
    image_url: item.image_url,
    product_url: item.product_url,
    features: item.features ?? [],
    currency: item.currency ?? 'RUB',
    availability: item.availability ?? 'unknown',
    matched_query: normalizedQuery.original,
    normalized_query: normalizedQuery.normalized,
    relevance_score,
    fetched_at: new Date().toISOString(),
    raw_payload: {
      ...item,
      retrieval_mode: retrievalMode,
      source_url: sourceUrl,
    },
  };
}

function createFallbackAdapter(source, items) {
  return {
    name: source,
    async search(normalizedQuery) {
      return items
        .map((item) => toOffer(source, item, normalizedQuery))
        .filter((offer) => offer.relevance_score >= 20)
        .sort((a, b) => b.relevance_score - a.relevance_score || a.price - b.price);
    },
  };
}

function createHybridAdapter({ source, liveUrls, fallbackItems, fetchImpl }) {
  const fallbackAdapter = createFallbackAdapter(source, fallbackItems);

  return {
    name: source,
    async search(normalizedQuery) {
      const liveResult = await fetchAndParseOffers({
        source,
        normalizedQuery,
        urls: liveUrls(normalizedQuery.normalized),
        fetchImpl,
      });

      if (liveResult.liveHit && liveResult.offers.length > 0) {
        return liveResult.offers;
      }

      const fallbackOffers = await fallbackAdapter.search(normalizedQuery);
      if (fallbackOffers.length === 0) {
        return [];
      }

      const fallbackReason = liveResult.attempts.length > 0
        ? `live fetch blocked or empty after ${liveResult.attempts.length} attempts`
        : 'live fetch not attempted';

      return fallbackOffers.map((offer) => ({
        ...offer,
        raw_payload: {
          ...offer.raw_payload,
          fallback_reason: fallbackReason,
          live_attempts: liveResult.attempts,
        },
      }));
    },
  };
}

function createWildberriesAdapter({
  fetchImpl = globalThis.fetch,
  wbApiToken = process.env.WB_X_WBAAS_TOKEN,
  wbCookie = process.env.WB_COOKIE,
  wbPow = process.env.WB_X_POW,
} = {}) {
  const fallbackAdapter = createFallbackAdapter('wildberries', wbItems);

  return {
    name: 'wildberries',
    async search(normalizedQuery) {
      const liveResult = await fetchWildberriesOffers({
        source: 'wildberries',
        normalizedQuery,
        fetchImpl,
        token: wbApiToken,
        cookie: wbCookie,
        pow: wbPow,
      });

      if (liveResult.liveHit && liveResult.offers.length > 0) {
        return liveResult.offers;
      }

      const fallbackOffers = await fallbackAdapter.search(normalizedQuery);
      if (fallbackOffers.length === 0) {
        return [];
      }

      const fallbackReason = liveResult.attempts.length > 0
        ? `wb api blocked or empty after ${liveResult.attempts.length} attempts`
        : 'wb api not attempted';

      return fallbackOffers.map((offer) => ({
        ...offer,
        raw_payload: {
          ...offer.raw_payload,
          fallback_reason: fallbackReason,
          live_attempts: liveResult.attempts,
        },
      }));
    },
  };
}

export function buildAdapters({
  fetchImpl = globalThis.fetch,
  wbApiToken = process.env.WB_X_WBAAS_TOKEN,
  wbCookie = process.env.WB_COOKIE,
  wbPow = process.env.WB_X_POW,
} = {}) {
  return [
    createWildberriesAdapter({
      fetchImpl,
      wbApiToken,
      wbCookie,
      wbPow,
    }),
    createHybridAdapter({
      source: 'ozon',
      liveUrls: (query) => [`https://www.ozon.ru/search/?text=${encodeURIComponent(query)}`],
      fallbackItems: ozonItems,
      fetchImpl,
    }),
    createHybridAdapter({
      source: 'yandex_market',
      liveUrls: (query) => [`https://market.yandex.ru/search?text=${encodeURIComponent(query)}`],
      fallbackItems: yandexItems,
      fetchImpl,
    }),
    createDynamicAdapter({ fetchImpl }),
  ];
}

function createDynamicAdapter({ fetchImpl = globalThis.fetch } = {}) {
  return {
    name: 'dynamic',
    async search(normalizedQuery) {
      for (const candidate of dynamicCandidates) {
        const liveResult = await fetchAndParseOffers({
          source: 'dynamic',
          normalizedQuery,
          urls: candidate.urls(normalizedQuery.normalized),
          fetchImpl,
        });

        if (liveResult.liveHit && liveResult.offers.length > 0) {
          return liveResult.offers.map((offer) => ({
            ...offer,
            raw_payload: {
              ...offer.raw_payload,
              candidate: candidate.name,
            },
          }));
        }

        const fallbackOffers = candidate.items
          .map((item) => toOffer('dynamic', item, normalizedQuery, 'fallback'))
          .filter((offer) => offer.relevance_score >= 20)
          .sort((a, b) => b.relevance_score - a.relevance_score || a.price - b.price);

        if (fallbackOffers.length > 0) {
          return fallbackOffers.map((offer) => ({
            ...offer,
            raw_payload: {
              ...offer.raw_payload,
              candidate: candidate.name,
              live_attempts: liveResult.attempts,
              fallback_reason: 'dynamic live source unavailable',
            },
          }));
        }
      }

      return [];
    },
  };
}
