# Project Memory Bank

## 1. Current Focus
* **Active Task:** WB-first official API card access with external auth token path
* **Status:** In Progress (runtime-blocked for true live data)

## 2. Tech Stack & Architecture
* **Stack:** Not yet established in repo; backend CLI is required
* **Key Decisions:** Scope is backend only; CLI, adapters, normalization, anti-blocking, deduplication, and tests are in scope

## 3. Critical Context & Constraints
* No UI, design, pitch deck, or ML work in this task scope
* Project requires 4 sources: Wildberries, Ozon, Yandex Market, and a dynamic 4th source
* Must preserve partial results when some sources fail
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

## 5. Next Steps
1. Install `playwright` in runtime environment and run `npm run wb:token-provider`
2. Configure `WB_AUTH_PROVIDER_URL` (and optional bearer secret) for the main backend process
3. Re-run WB live checks and confirm either official or internal WB path returns `200` with non-empty products
4. Keep `PROJECT_STATE.md` and `memory_bank.md` updated after each completed block
