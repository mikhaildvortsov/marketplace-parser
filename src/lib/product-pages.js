import { scoreOffer } from './query.js';

const BLOCK_PATTERNS = [
  /доступ ограничен/i,
  /похоже, вы используете vpn/i,
  /похоже, нет соединения/i,
  /captcha/i,
  /forbidden/i,
  /access denied/i,
];

function safeJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function collectJsonLdProducts(node, results = [], seen = new Set()) {
  if (!node || typeof node !== 'object' || seen.has(node)) {
    return results;
  }

  seen.add(node);

  const type = Array.isArray(node['@type']) ? node['@type'] : [node['@type']];
  if (type.includes('Product')) {
    results.push(node);
  }

  if (Array.isArray(node.itemListElement)) {
    for (const item of node.itemListElement) {
      if (item?.item) {
        collectJsonLdProducts(item.item, results, seen);
      } else {
        collectJsonLdProducts(item, results, seen);
      }
    }
  }

  for (const value of Object.values(node)) {
    if (Array.isArray(value)) {
      for (const entry of value) collectJsonLdProducts(entry, results, seen);
    } else if (value && typeof value === 'object') {
      collectJsonLdProducts(value, results, seen);
    }
  }

  return results;
}

function collectProductLikeObjects(node, results = [], seen = new Set()) {
  if (!node || typeof node !== 'object' || seen.has(node)) {
    return results;
  }

  seen.add(node);

  const hasName = typeof node.name === 'string' || typeof node.title === 'string';
  const offers = node.offers;
  const hasPrice =
    typeof node.price === 'number' ||
    typeof node.price === 'string' ||
    (Array.isArray(offers) && offers.some((entry) => entry && (entry.price != null || entry.priceValue != null))) ||
    (!Array.isArray(offers) && offers && (offers.price != null || offers.priceValue != null));
  const hasMedia = Boolean(node.image || node.url);

  if (hasName && hasPrice && hasMedia) {
    results.push(node);
  }

  for (const value of Object.values(node)) {
    if (Array.isArray(value)) {
      for (const entry of value) collectProductLikeObjects(entry, results, seen);
    } else if (value && typeof value === 'object') {
      collectProductLikeObjects(value, results, seen);
    }
  }

  return results;
}

export function isBlockedResponse(status, html) {
  if ([403, 429, 498].includes(status)) return true;
  return BLOCK_PATTERNS.some((pattern) => pattern.test(html));
}

export function extractJsonLdProducts(html) {
  const products = [];
  const scriptPattern = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;

  while ((match = scriptPattern.exec(html))) {
    const data = safeJsonParse(match[1].trim());
    if (!data) continue;

    if (Array.isArray(data)) {
      for (const entry of data) {
        collectJsonLdProducts(entry, products);
      }
    } else {
      collectJsonLdProducts(data, products);
    }
  }

  return products;
}

export function extractNextDataProducts(html) {
  const match = html.match(/<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!match) {
    return [];
  }

  const data = safeJsonParse(match[1].trim());
  if (!data) {
    return [];
  }

  return collectProductLikeObjects(data);
}

function normalizeAvailability(value) {
  if (!value) return 'unknown';
  const text = String(value).toLowerCase();
  if (text.includes('instock')) return 'in_stock';
  if (text.includes('outofstock')) return 'out_of_stock';
  return 'unknown';
}

function toArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function productToItem(product) {
  const offer = Array.isArray(product.offers) ? product.offers[0] : product.offers;
  const image = toArray(product.image)[0] ?? '';
  return {
    title: product.name ?? product.title ?? '',
    image_url: image,
    product_url: product.url ?? offer?.url ?? '',
    price: Number(offer?.price ?? product.price),
    currency: offer?.priceCurrency ?? product.priceCurrency ?? 'RUB',
    features: toArray(product.additionalProperty)
      .map((entry) => {
        if (!entry) return null;
        if (typeof entry === 'string') return entry;
        if (entry.name && entry.value) return `${entry.name}: ${entry.value}`;
        return null;
      })
      .filter(Boolean),
    availability: normalizeAvailability(offer?.availability),
    raw_payload: product,
  };
}

export function offersFromProducts(products, { source, normalizedQuery, sourceUrl, retrievalMode }) {
  return products
    .map((product) => productToItem(product))
    .filter((item) => item.title && Number.isFinite(item.price))
    .map((item) => ({
      source,
      title: item.title,
      price: item.price,
      image_url: item.image_url,
      product_url: item.product_url,
      features: item.features,
      currency: item.currency,
      availability: item.availability,
      matched_query: normalizedQuery.original,
      normalized_query: normalizedQuery.normalized,
      relevance_score: scoreOffer(normalizedQuery.tokens, item),
      fetched_at: new Date().toISOString(),
      raw_payload: {
        ...item.raw_payload,
        retrieval_mode: retrievalMode,
        source_url: sourceUrl,
      },
    }))
    .sort((a, b) => b.relevance_score - a.relevance_score || a.price - b.price);
}

export async function fetchHtml(url, { fetchImpl = globalThis.fetch, userAgent, timeoutMs = 15000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('timeout')), timeoutMs);

  try {
    const response = await fetchImpl(url, {
      signal: controller.signal,
      headers: {
        'user-agent': userAgent ?? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36',
        accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'accept-language': 'ru-RU,ru;q=0.9,en;q=0.8',
      },
      redirect: 'follow',
    });

    const html = await response.text();
    return {
      ok: response.ok,
      status: response.status,
      html,
      finalUrl: response.url ?? url,
      blocked: isBlockedResponse(response.status, html),
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      html: '',
      finalUrl: url,
      blocked: true,
      error,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchAndParseOffers({
  source,
  normalizedQuery,
  urls,
  fetchImpl,
  parser = extractJsonLdProducts,
}) {
  const attempts = [];

  for (const url of urls) {
    const fetched = await fetchHtml(url, { fetchImpl });
    attempts.push({
      url,
      final_url: fetched.finalUrl,
      status: fetched.status,
      blocked: fetched.blocked,
      ok: fetched.ok,
      html_length: fetched.html?.length ?? 0,
      error_name: fetched.error?.name,
      error_message: fetched.error?.message,
      error_cause: fetched.error?.cause?.message,
    });
    if (!fetched.ok || fetched.blocked || !fetched.html) {
      continue;
    }

    const products = parser(fetched.html);
    const structuredProducts = products.length ? products : extractNextDataProducts(fetched.html);
    if (!structuredProducts.length) {
      continue;
    }

    return {
      offers: offersFromProducts(structuredProducts, {
        source,
        normalizedQuery,
        sourceUrl: fetched.finalUrl,
        retrievalMode: 'live',
      }),
      attempts,
      liveHit: true,
    };
  }

  return {
    offers: [],
    attempts,
    liveHit: false,
  };
}
