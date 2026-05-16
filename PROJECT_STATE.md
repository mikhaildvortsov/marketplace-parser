# Project State

- Date: 2026-05-16
- Repo status: backend scaffold present; live marketplace diagnostics verified.
- Reviewed refs: `/Users/dvortsovmikhail/Desktop/main.py`, `Duff89/wb_parse_search_phrase`, strategy doc from Downloads.
- Scope: backend only, CLI is enough, no UI/design/ML/pitch work in my zone.
- Core requirements: WB, Ozon, Yandex Market, dynamic 4th source, normalization, anti-blocking, deduplication, strict tests.
- Rule: update this file after every completed task with what changed and what remains.

## Done
- Backend TЗ fixed.
- Root `AGENTS.md` created.
- Project context and state tracking established.
- Session 1: `BACKEND_TZ.md` and `PROJECT_STATE.md` reviewed; repo remains at requirements/planning stage with no source code yet.
- Session 2: bootstrapped a Node backend scaffold with CLI, query normalization, deduplication, resilient execution, deterministic source adapters, and passing tests.
- Session 3: extended CLI with `--sources` and `--out`, verified JSON file output, and kept tests green.
- Session 4: added execution logging with cache-hit and retry metadata, plus CLI verbose diagnostics; tests remain green.
- Session 5: introduced live/fallback marketplace adapters with JSON-LD parsing and blocked-response detection; CLI still works through fallback fixtures in this environment.
- Session 6: added a short `README.md` with CLI usage, examples, tests, and live-fetch fallback notes; smoke-run and test suite remain green.
- Session 7: added edge-case coverage for blocked markers and empty/unparsable live HTML; fallback remains stable and smoke-run still passes.
- Session 8: exposed per-source counts in the API response and CLI human output; tests now cover the new summary shape.
- Session 9: added `__NEXT_DATA__` live parsing fallback for pages that do not expose `application/ld+json`; tests and CLI smoke remain green.
- Session 10: verified dynamic source can also parse `__NEXT_DATA__` payloads; test suite and CLI smoke remain green.
- Session 11: added coverage for network errors in `fetchAndParseOffers`; failures now record blocked attempts and fallback remains stable.
- Session 12: added an `npm run demo` script for a one-command verbose showcase; tests and demo run remain green.
- Session 13: clarified in README that `Per source` counts are post-dedupe and respect `--limit`.
- Session 14: added `npm run demo:json` for a one-command JSON showcase; test suite and demo run remain green.
- Session 15: verified real Wildberries and Ozon access from this environment; Wildberries returns HTTP 498 with a JS-gated page, Ozon hits a redirect loop that ends in `fetch failed` / redirect count exceeded; fallback remains stable and live attempt diagnostics now preserve the error cause.
- Session 16: confirmed the official Wildberries search/data path (`/webapi/search/data`) and official card API (`card.wb.ru/cards/v1/detail`), but both are blocked here by WB anti-bot/x-pow responses (`498` and `404` with x-pow challenge); no live WB payload could be extracted in this environment.
- Session 17: found the official WB antibot flow end-to-end: the search page returns `x-wbaas-token: get`, `create-token` responds with `498 challenge is required`, and the challenge payload points to `/__wbaas/challenges/antibot/statics/challenge_fingerprint_v1.0.23.js`; this is the legit non-HTML path, but the challenge solver still needs a real browser-like runtime or an existing `x_wbaas_token` to finish token minting here.
- Session 18: replaced the Wildberries adapter live path with official JSON API flow (`/webapi/search/data` -> `card.wb.ru/cards/v1/detail`) using auth headers from env (`WB_X_WBAAS_TOKEN`, optional `WB_X_POW`, `WB_COOKIE`), added explicit WB API blocker diagnostics and tests, and verified in this environment that even with a dummy token search still returns `498` and falls back safely.
- Session 19: added automatic WB auth bootstrap via backend token-provider endpoint (`WB_AUTH_PROVIDER_URL`, optional `WB_AUTH_PROVIDER_TOKEN`) so end users do not need to pass tokens manually; tests cover provider-based auth path and full suite remains green.
- Session 20: user-side live check without VPN suspicion confirmed WB anti-bot behavior persists: `search/data` returns `498` with `x-wbaas-token: get` and challenge HTML (`Почти готово...`, IP `79.104.4.208`), while `cards/v1/detail` returns `404` with `x-pow: status=invalid;challenge=...`; this validates that access still requires a valid server-side token/pow flow, not just VPN disable.
- Session 21: reviewed external reference repo `Duff89/wb_parse_search_phrase`; it uses SeleniumBase to auto-acquire `x_wbaas_token`, then queries WB internal search endpoint (`/__internal/u-search/exactmatch/.../search`) with async batching and price-range splitting to bypass page limits; these patterns confirm our provider-first architecture direction, but direct dependency on private/internal endpoints remains a stability risk.
- Session 22: integrated WB internal catalog fallback into backend flow: after official API attempts (`search/data` -> `cards/v1/detail`) the parser now auto-tries `__internal/u-search/exactmatch/ru/common/v18/search` (`filters` + `catalog` with page/price ranges) using the same auth headers; fixed an early-return bug so internal fallback now runs even when official search is immediately blocked.
- Session 23: implemented periodic WB token-provider service for automatic token refresh: added browser resolver (`playwright`) to obtain `x_wbaas_token`, scheduler with retry-safe state (`token`, `updatedAt`, `lastError`), and local HTTP provider endpoints (`/health`, `/token`, `/refresh`); main parser can consume it via existing `WB_AUTH_PROVIDER_URL` flow.
- Session 24: validated token-provider runtime end-to-end with user: `/health` and `/token` return `has_token=true` and `200`, but WB live requests still return `498` on both official and internal endpoints, so parser remains on deterministic fallback; likely cause is token context mismatch/staleness (token minted before network change) and requires forced refresh or restart in the current network egress.
- Session 25: hardened browser token resolver against transient page/context closure (`Target page, context or browser has been closed`): replaced fragile `page.waitForTimeout` with cookie polling loop over multiple context attempts; provider now retries token acquisition instead of failing on first closed-tab challenge cycle.
- Session 26: validated refreshed local token flow with VPN off: provider successfully refreshes token repeatedly (`refresh_count` increments, no errors, token payload now tied to local IP context), but both WB live endpoints still return `498`; conclusion: `x_wbaas_token` alone is insufficient in this environment and WB requires a valid challenge continuation (`x-pow`/equivalent anti-bot signal) for API access.
- Session 27: initialized git remote handoff and published the full backend state to `https://github.com/mikhaildvortsov/wb-parser` (`main` branch), including WB token-provider, tests, diagnostics, and project state files for continuation by another developer.
- Session 28: translated `README.md` fully to Russian while preserving command examples, CLI flags, and behavior notes.
- Session 29: expanded `README.md` with complete terminal runbook for end-to-end verification: token-provider startup, `/health`/`/token`/`/refresh` checks, WB CLI run via provider, direct WB endpoint diagnostics, and test command.

## Remaining
- Replace fixture-backed adapters with live Wildberries, Ozon, Yandex Market, and dynamic 4th-source integrations.
- Expand edge-case coverage for malformed responses, 403/429 handling, and cache behavior.
- Add usage notes/README if needed for demo handoff.
- CLI now supports JSON export to a file and source filtering; document this if README is added later.
- Execution logs now expose cache hits and retry attempts per source.
- Live adapter path exists and is exercised by tests, but current network environment still forces fallback for WB/Ozon/Yandex.
- `README.md` now captures run commands, flags, and known live-fetch limitations.
- Tests now cover blocked markers and 200 OK responses without parsable product data.
- Result payload now includes `source_counts` for each selected source, which improves demo readability.
- Live page parsing now falls back to `__NEXT_DATA__` when JSON-LD is absent.
- Dynamic source uses the same `__NEXT_DATA__` fallback path when it gets a live hit.
- Network errors in live fetches are now covered by tests and remain non-fatal.
- `npm run demo` now provides a one-command showcase for the current CLI flow.
- README now clarifies that per-source counts reflect the returned set, not the raw source scan.
- `npm run demo:json` now provides a one-command JSON showcase.
- Wildberries now attempts official API card access before fallback and no longer depends on WB HTML parsing for its live path.
- Wildberries auth can now be pulled automatically from a server-side provider endpoint before API calls.
- External reference confirms token-provider approach is practical (browser runtime mints token, backend consumes it).
- WB live flow now has two automatic backend paths: official API first, internal API second, then deterministic fallback fixtures.
- Added standalone backend command `npm run wb:token-provider` for continuous token refresh and distribution.

## Risks
- Current source layer is deterministic demo data, not real marketplace scraping.
- Dynamic source selection is implemented in adapter form, but it still uses local fixtures.
- Diagnostic logging is present, but live marketplace integration is still pending.
- In this environment, direct marketplace fetches are blocked or captcha-gated, so live adapters usually degrade to fallback fixtures.
- WB live access is blocked at the official API layer in this environment, not only at the HTML layer.
- Official WB search/data and card API calls currently return anti-bot/x-pow responses here.
- Documentation is still minimal and should be expanded only if handoff needs it.
- Empty live responses now have explicit coverage, but they still route to fallback fixtures by design.
- The result shape is now a little clearer for both machine and human consumers.
- Live parsing now handles one more common frontend pattern without affecting fallback stability.
- Live parsing coverage now includes both marketplace adapters and the dynamic source.
- Network-failure behavior is now explicit in tests.
- Demo startup is now simpler for handoff.
- Demo output wording is now less ambiguous.
- JSON demo startup is now simpler for handoff.
- Live fetch diagnostics now preserve `error_name`, `error_message`, and `error_cause` for blocked attempts.
- WB live mode now depends on externally provided auth material (`WB_X_WBAAS_TOKEN` and/or `WB_X_POW`), and without valid values the adapter reports an explicit auth blocker before fallback.
- If provider auth is configured but unavailable/invalid, adapter now records `auth_provider` attempt and still degrades safely to fallback.

## Blockers
- WB live data remains blocked by anti-bot/x-pow, so the next backend step is to add token-capable WB access or confirm a browser/session that can mint the official token.
- WB live data now has a confirmed official token flow, but the challenge solver is not yet runnable in this environment; the next step is either a browser-capable solver path or an externally supplied `x_wbaas_token`.
- WB official API flow is implemented, but valid token minting is still blocked in this runtime, so real card payload access remains blocked by `498` unless a valid external token/session is supplied.
- True live WB access remains blocked in this runtime until the external provider returns a valid token/session minted in a token-capable environment.
- Adopting internal/private WB endpoints can improve coverage but increases breakage/legal risk versus official endpoints.
- Internal fallback adds resilience but can still be blocked with `498` in this environment when token/pow are invalid.
- Token resolver requires `playwright` installed and a token-capable runtime/IP; without that, provider reports `token_not_ready`.
