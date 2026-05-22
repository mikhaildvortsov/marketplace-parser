// Stealth-browser scrapers for Wildberries, Ozon and Yandex Market.
// Routes through a sandboxed anti-detect Firefox instance (see stealth-browser.js).
// If the service is unreachable, callers in scraper.js fall back to the standard path.

import * as sb from './stealth-browser.js';
import {
  toOffer,
} from './playwright-scraper.js';
import { enrichOffersWithSpecs } from './item-details.js';

const BLOCK_MARKERS = ['доступ ограничен', 'captcha', 'вы не робот', 'access denied', 'проверка', 'using a vpn', 'are you a robot'];

function looksBlocked(title) {
  const t = (title ?? '').toLowerCase();
  return BLOCK_MARKERS.some((m) => t.includes(m));
}

// ─── OZON ────────────────────────────────────────────────────────────────────
// Reads product tiles from the rendered DOM. We scroll twice after initial load
// so lazy-loaded cards below the fold are present before extraction.
// Each /product/ link is walked up to an ancestor that holds a "₽" price;
// title = longest non-badge text node in that tile.
const OZON_DOM_EXTRACT = `(() => {
  const out = [], seen = new Set();
  for (const a of document.querySelectorAll('a[href*="/product/"]')) {
    const m = (a.getAttribute('href') || '').match(/\\/product\\/[^?#]+/);
    if (!m || seen.has(m[0])) continue;
    let box = a;
    for (let i = 0; i < 5 && box; i++) { if (/₽/.test(box.textContent || '')) break; box = box.parentElement; }
    if (!box) continue;
    const priceM = (box.textContent || '').replace(/\\s+/g, ' ').match(/([\\d ]{2,})₽/);
    if (!priceM) continue;
    const texts = [...box.querySelectorAll('span, a')]
      .map((e) => (e.textContent || '').replace(/\\s+/g, ' ').trim())
      .filter((t) => t.length > 12 && !/₽/.test(t));
    const title = texts.sort((x, y) => y.length - x.length)[0] || (a.textContent || '').trim();
    if (!title) continue;
    seen.add(m[0]);
    out.push({ title: title.slice(0, 120), price: priceM[1].replace(/\\s/g, ''), url: 'https://www.ozon.ru' + m[0] });
  }
  return JSON.stringify(out);
})()`;

function ozonTileToItem(tile) {
  const price = Number(tile.price);
  if (!tile.title || !Number.isFinite(price) || price <= 0) return null;
  return { title: tile.title, price, image_url: '', product_url: tile.url ?? '', features: [], availability: 'unknown' };
}

async function extractOzonItems(tabId, timeoutMs) {
  // Two scroll passes + short settle to load lazy cards below the fold.
  await sb.scroll(tabId, { amount: 1200, timeoutMs });
  await sb.waitMs(tabId, 1500, { timeoutMs });
  await sb.scroll(tabId, { amount: 1200, timeoutMs });
  await sb.waitMs(tabId, 1500, { timeoutMs });

  const raw = await sb.evaluate(tabId, OZON_DOM_EXTRACT, { timeoutMs });
  let tiles = [];
  try { tiles = JSON.parse(typeof raw === 'string' ? raw : '[]'); } catch { /* ignore */ }
  return tiles.map(ozonTileToItem).filter(Boolean);
}

// ─── WILDBERRIES ─────────────────────────────────────────────────────────────
// WB renders product cards via SPA after a JS challenge. settleMs = 12s gives
// the challenge time to complete; DOM extraction mirrors the Ozon approach.
const WB_DOM_EXTRACT = `(() => {
  const out = [], seen = new Set();
  for (const a of document.querySelectorAll('a[href*="/detail.aspx"], a[href*="/catalog/"][href*="/detail"]')) {
    const href = a.getAttribute('href') || '';
    const m = href.match(/\\/catalog\\/(\\d+)\\/detail/);
    if (!m || seen.has(m[1])) continue;
    let box = a;
    for (let i = 0; i < 6 && box; i++) { if (/₽/.test(box.textContent || '')) break; box = box.parentElement; }
    if (!box) continue;
    const priceM = (box.textContent || '').replace(/\\s+/g, ' ').match(/([\\d ]{2,})₽/);
    if (!priceM) continue;
    const texts = [...box.querySelectorAll('span, a, p')]
      .map((e) => (e.textContent || '').replace(/\\s+/g, ' ').trim())
      .filter((t) => t.length > 8 && !/₽/.test(t));
    const title = texts.sort((x, y) => y.length - x.length)[0] || (a.textContent || '').trim();
    if (!title) continue;
    seen.add(m[1]);
    out.push({ title: title.slice(0, 120), price: priceM[1].replace(/\\s/g, ''), url: 'https://www.wildberries.ru/catalog/' + m[1] + '/detail.aspx' });
  }
  return JSON.stringify(out);
})()`;

async function extractWbItems(tabId, timeoutMs) {
  const raw = await sb.evaluate(tabId, WB_DOM_EXTRACT, { timeoutMs });
  let tiles = [];
  try { tiles = JSON.parse(typeof raw === 'string' ? raw : '[]'); } catch { /* ignore */ }
  return tiles.map(ozonTileToItem).filter(Boolean);
}

// ─── YANDEX MARKET ───────────────────────────────────────────────────────────
const YM_DOM_EXTRACT = `(() => {
  const out = [];
  for (const a of document.querySelectorAll('article')) {
    const title = a.querySelector('[data-auto="snippet-title"]')?.textContent?.trim();
    if (!title) continue;
    const priceEl = a.querySelector('[data-auto="snippet-price-current"]');
    const priceText = priceEl?.textContent?.trim() ?? '';
    const priceM = priceText.replace(/\\s/g, '').match(/(\\d+)/);
    if (!priceM) continue;
    const url = a.querySelector('a[href*="/card/"]')?.href
      ?? a.querySelector('a[href*="/product/"]')?.href ?? '';
    out.push({ title: title.slice(0, 120), price: priceM[1], url });
  }
  return JSON.stringify(out);
})()`;

function ymTileToItem(tile) {
  const price = Number(tile.price);
  if (!tile.title || !Number.isFinite(price) || price <= 0) return null;
  return { title: tile.title, price, image_url: '', product_url: tile.url ?? '', features: [], availability: 'unknown' };
}

async function extractYmItems(tabId, timeoutMs) {
  const raw = await sb.evaluate(tabId, YM_DOM_EXTRACT, { timeoutMs });
  let tiles = [];
  try { tiles = JSON.parse(typeof raw === 'string' ? raw : '[]'); } catch { /* ignore */ }
  return tiles.map(ymTileToItem).filter(Boolean);
}

// ─── CORE ────────────────────────────────────────────────────────────────────
async function scrapeViaStealth({ source, searchUrl, extractItems, normalizedQuery, limit, retrievalMode, timeoutMs, settleMs = 6000, enrichSpecs = false, specsTopN = 5 }) {
  const attempts = [];
  let tabId = null;
  try {
    tabId = await sb.openTab(searchUrl, { sessionKey: source, timeoutMs });
    attempts.push({ step: 'open_tab', endpoint: searchUrl, blocked: false, ok: true });

    await sb.waitMs(tabId, settleMs, { timeoutMs });

    const title = await sb.evaluate(tabId, 'document.title', { timeoutMs }).catch(() => '');
    const blocked = looksBlocked(title);

    const items = blocked ? [] : await extractItems(tabId, timeoutMs);
    attempts.push({
      step: 'extract',
      endpoint: searchUrl,
      status: 200,
      blocked: blocked || items.length === 0,
      ok: items.length > 0,
      error_message: blocked ? `interstitial: ${title}`.slice(0, 80) : undefined,
    });

    const seen = new Set();
    const offers = [];
    for (const item of items) {
      if (!item) continue;
      const key = item.title + ':' + item.price;
      if (seen.has(key)) continue;
      seen.add(key);
      offers.push(toOffer(source, item, normalizedQuery, retrievalMode));
      if (offers.length >= limit) break;
    }
    const sorted = offers.sort((a, b) => b.relevance_score - a.relevance_score || a.price - b.price);
    if (enrichSpecs && sorted.length > 0) {
      await enrichOffersWithSpecs(sorted, { topN: specsTopN, timeoutMs });
    }
    return { offers: sorted, attempts, liveHit: sorted.length > 0 };
  } catch (err) {
    attempts.push({ step: 'stealth', blocked: true, error_message: err.message });
    return { offers: [], attempts, liveHit: false };
  } finally {
    if (tabId) await sb.closeTab(tabId);
  }
}

function scrapeWildberriesStealth({ normalizedQuery, limit = 20, timeoutMs = 60000, enrichSpecs = false, specsTopN = 5 } = {}) {
  return scrapeViaStealth({
    source: 'wildberries',
    searchUrl: `https://www.wildberries.ru/catalog/0/search.aspx?search=${encodeURIComponent(normalizedQuery.normalized)}`,
    extractItems: extractWbItems,
    normalizedQuery,
    limit,
    retrievalMode: 'live_wb_stealth',
    settleMs: 12000,
    timeoutMs,
    enrichSpecs,
    specsTopN,
  });
}

function scrapeOzonStealth({ normalizedQuery, limit = 20, timeoutMs = 60000, enrichSpecs = false, specsTopN = 5 } = {}) {
  return scrapeViaStealth({
    source: 'ozon',
    searchUrl: `https://www.ozon.ru/search/?text=${encodeURIComponent(normalizedQuery.normalized)}&from_global=true`,
    extractItems: extractOzonItems,
    normalizedQuery,
    limit,
    retrievalMode: 'live_ozon_stealth',
    timeoutMs,
    enrichSpecs,
    specsTopN,
  });
}

const YM_RS_TOKEN = 'eJwzEv_EKMLBKLDwEKsEg8azbh6NVUdYNT6fYQUAWiMIFg,,';

function scrapeYandexMarketStealth({ normalizedQuery, limit = 20, timeoutMs = 60000, enrichSpecs = false, specsTopN = 5 } = {}) {
  return scrapeViaStealth({
    source: 'yandex_market',
    searchUrl: `https://market.yandex.ru/search?text=${encodeURIComponent(normalizedQuery.normalized)}&rs=${encodeURIComponent(YM_RS_TOKEN)}`,
    extractItems: extractYmItems,
    normalizedQuery,
    limit,
    retrievalMode: 'live_ym_stealth',
    timeoutMs,
    enrichSpecs,
    specsTopN,
  });
}

export { scrapeOzonStealth, scrapeYandexMarketStealth, scrapeWildberriesStealth };
