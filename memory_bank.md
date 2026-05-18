# Project Memory Bank

## 1. Current Focus
* **Active Task:** Surface parsed cards with price and technical characteristics in CLI verbose output while preserving deduped summary output
* **Status:** In Progress

## 2. Tech Stack & Architecture
* **Stack:** Not yet established in repo; backend CLI is required
* **Key Decisions:** Scope is backend only; CLI, adapters, normalization, anti-blocking, deduplication, and tests are in scope

## 3. Critical Context & Constraints
* No UI, design, pitch deck, or ML work in this task scope
* Project requires 4 sources: Wildberries, Ozon, Yandex Market, and a public RU 4th source without API keys
* Must preserve partial results when some sources fail
* Ozon must use composer/API JSON parsing only; HTML parsing is not allowed
* `PROJECT_STATE.md` is mandatory and must be updated after completed tasks

## 4. Decision Log
* **[Session 1]:** Read `BACKEND_TZ.md` and `PROJECT_STATE.md`; confirmed repo is still at requirements/state-tracking stage with no source code yet
* **[Session 2]:** Bootstrapped a Node CLI backend with normalization, deduplication, resilience, deterministic adapters, and passing tests
* **[Session 3]:** Extended CLI with source filtering and JSON file output; smoke-tested with passing results
* **[Session 4]:** Added execution logs with cache-hit and retry metadata, plus verbose CLI diagnostics
* **[Session 5]:** Added live/fallback marketplace adapters, JSON-LD parsing, and blocked-response detection; fallback still carries demo in this environment
* **[Session 6]:** Added a short README with CLI usage, examples, tests, and live-fetch fallback notes
* **[Session 7]:** Added tests for blocked markers and empty/unparsable live responses; fallback behavior remains stable
* **[Session 8]:** Exposed per-source counts in the API response and CLI output for clearer demos
* **[Session 9]:** Added `__NEXT_DATA__` parsing fallback for live pages without JSON-LD
* **[Session 10]:** Verified the dynamic source also uses the `__NEXT_DATA__` fallback path
* **[Session 11]:** Added coverage for network errors in live fetch attempts
* **[Session 12]:** Added `npm run demo` for a one-command verbose showcase
* **[Session 13]:** Clarified that CLI per-source counts are post-dedupe and respect limits
* **[Session 14]:** Added `npm run demo:json` for a one-command JSON showcase
* **[Session 15]:** Verified real Wildberries and Ozon fetches in this environment; Wildberries returns HTTP 498 with a JS-gated page, Ozon follows a redirect loop that ends in `fetch failed` / redirect count exceeded; fallback still returns partial results, and live attempt diagnostics now preserve error causes
* **[Session 16]:** Confirmed official WB search/data and card API endpoints exist, but both are blocked in this environment by anti-bot/x-pow responses, so live WB data still cannot be extracted without a token-capable path
* **[Session 17]:** Found the official WB antibot flow: the page advertises `x-wbaas-token: get`, `create-token` returns a `challenge` with `scriptPath` and `payload`, and the solver bundle is `/__wbaas/challenges/antibot/statics/challenge_fingerprint_v1.0.23.js`; the blocker is now the missing browser-like challenge solver or an existing `x_wbaas_token`
* **[Session 18]:** Switched Wildberries live flow from HTML parsing to official JSON API calls (`/webapi/search/data` then `card.wb.ru/cards/v1/detail`) with env-based auth inputs (`WB_X_WBAAS_TOKEN`, optional `WB_X_POW`, `WB_COOKIE`), added WB API tests, and verified that this environment still returns `498` without a valid externally minted token/session
* **[Session 19]:** Added automatic auth bootstrap for WB via backend token provider (`WB_AUTH_PROVIDER_URL`, optional `WB_AUTH_PROVIDER_TOKEN`), so clients do not need to handle WB tokens manually; covered by tests and full suite passes
* **[Session 20]:** Verified with user-provided raw curl outputs that disabling VPN alone is insufficient: WB still answers `498` + challenge page on `search/data`, and `cards/v1/detail` still requires valid `x-pow` (`status=invalid;challenge=...`)
* **[Session 21]:** Reviewed `Duff89/wb_parse_search_phrase`: it automatically obtains `x_wbaas_token` via headless SeleniumBase, then fetches WB internal search data asynchronously with price-range splitting; this validates our server-side auth provider direction, while highlighting risk of relying on private/internal WB endpoints
* **[Session 22]:** Integrated those ideas into current backend: added automatic internal WB fallback (`__internal/u-search/exactmatch`) after official API failures, with price-range + page probing and attempt logging; fixed control flow so internal fallback is actually executed on `498` from official search
* **[Session 23]:** Added periodic WB token-provider service: browser-based token resolver, scheduled refresher, and HTTP endpoints (`/health`, `/token`, `/refresh`) so backend can auto-consume fresh tokens through `WB_AUTH_PROVIDER_URL` without manual key handling by users
* **[Session 24]:** User confirmed provider is live and returning token (`/token` = 200), but backend still receives WB `498` on both official and internal requests; next validation step is forced token refresh/restart in the current (VPN-off) egress to eliminate stale/mismatched token context
* **[Session 25]:** Patched provider token resolver to tolerate closed pages/contexts during WB challenge flow by using multi-attempt context recreation plus cookie polling; this removes the immediate `page.waitForTimeout` crash mode seen in runtime logs
* **[Session 26]:** User re-ran full flow with VPN off and forced token refresh; provider is stable and returns fresh token, but WB `search_api` and internal filters still respond `498`, confirming that token-only auth is not enough and an additional anti-bot challenge signal (likely `x-pow`) is still required
* **[Session 27]:** Exported and pushed the full project to GitHub repository `mikhaildvortsov/wb-parser` on branch `main`; handoff-ready state now includes backend CLI, WB token-provider, fallback logic, and full test suite
* **[Session 28]:** Translated `README.md` to Russian for handoff/demo clarity without changing run commands or backend behavior
* **[Session 29]:** Added a full console runbook to `README.md` so another developer can fully test the system: install, provider run, endpoint checks, CLI run, direct WB diagnostics, and tests
* **[Session 30]:** Replaced the dynamic 4th source with Yandex XML API search; the adapter now uses the top 10 search results, fetches the linked pages, and extracts prices from structured data. Added tests and updated CLI/README references.
* **[Session 31]:** Switched the 4th source to Yandex Search API (`Api-Key` + `folderId`) after the user provided a real key. The adapter now calls `searchapi.api.cloud.yandex.net/v2/web/search`, decodes `rawData`, extracts top results, and fetches pages for price collection.
* **[Session 32]:** Added price-snippet fallback and price-oriented query expansion for Yandex Search API so the adapter can return offers even when fetched pages do not expose product markup; tests pass.
* **[Session 33]:** User hit Yandex Search API `code: 7 Permission denied`; diagnosis pointed to IAM/role mismatch or folder/key mismatch rather than parser failure.
* **[Session 34]:** Reverted the 4th source back to Yandex.XML per the original plan; the adapter now uses `user` + `key`, sends GET requests to `yandex.<domain>/search/xml`, parses XML docs, and keeps top-10 page-fetch + snippet fallback.
* **[Session 35]:** Replaced the restricted 4th source with `oldi.ru`, a public RU catalog that exposes search results and prices without API keys; wired the catalog to the new `oldi` adapter and updated docs/tests.
* **[Session 36]:** Verified the live `oldi` path with `node src/cli.js "кофемашина" --sources oldi --limit 3 --verbose`; the adapter returned three real offers and a 5,330-22,860 ₽ price range.
* **[Session 37]:** Added a PDF ingestion layer using `pdfjs-dist` plus a new `npm run pdf:ingest` CLI; it serializes procurement PDFs into JSON with per-page text, detected document type, and structured extraction for product registries and NMCK justifications.
* **[Session 38]:** User clarified they need the extraction spec, not a generic PDF parser; the next deliverable is a field-by-field schema for the provided `Реестр_товаров.pdf` and `НМЦК_Обоснование.pdf`.
* **[Session 39]:** Defined the universal data model direction: stable document metadata, normalized product identity, price/evidence/provenance, and raw text for downstream model extraction
* **[Session 40]:** Implemented `--schema` output for the live search CLI, mapping query results into a universal JSON shape with `document`, `items`, `top_sources`, and raw provenance fields; verified on `oldi` with a 10-result coffee search
* **[Session 41]:** Imported the Ozon composer-API JSON approach from `Halvanhelv/Sku`, replaced the Ozon HTML path with a composer-JSON parser using `catalog.searchResultsV2` and `cellTrackingInfo`, and verified the parser with tests; live Ozon access in this environment still stops at the antibot challenge
* **[Session 42]:** Reviewed the Habr Ozon article; it recommends Playwright-based anti-detect tactics (human delays, webdriver masking, rotating IPs). Those are evasion techniques and will not be implemented; Ozon remains on the composer-JSON path only
* **[Session 46]:** Defined a source-agnostic anti-blocking strategy: prefer official/public endpoints, enforce per-source rate limits, retries with budget, circuit breakers, TTL cache, dedupe, and graceful degradation; next step is to wire the policy layer into the existing adapters without adding evasion techniques
* **[Session 47]:** Implemented the shared policy layer in code: added error classification, per-source concurrency, in-flight dedupe, circuit breaker, stale-cache support, and health snapshots; tests pass
* **[Session 48]:** Added source-specific policy tuning hooks to adapter builders and expanded fixture-backed tests for 429, 403, timeout, and schema-drift failures; full test suite remains green
* **[Session 49]:** Exposed `parsed_offers` in the search result and made CLI verbose mode print every parsed card before dedupe; tests pass
* **[Session 50]:** Extended verbose CLI output to print technical characteristics for each parsed card alongside price and URL; tests remain green

## 5. Next Steps
1. Decide whether JSON mode should also surface parsed cards in a separate top-level section
2. Keep `PROJECT_STATE.md` and `memory_bank.md` updated after each completed block
    
