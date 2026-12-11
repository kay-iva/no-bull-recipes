# Security audit — v0.4

Scope: source review of shared Worker API, security helpers, local adapter, SQL migrations, browser rendering, media handling, export, configuration and automated regression tests. This is not a third-party penetration test or a certification of a live Cloudflare deployment. No production credentials/resources were available. Browser automation attempted on local Chromium returned ERR_BLOCKED_BY_ADMINISTRATOR; actual UI and CSP behavior must be checked on staging.

## Controls implemented / checked

| Threat | Control | Evidence / limitation |
|---|---|---|
| SQL injection | Prepared/bound SQL, bounded search tokens, allowlisted sort/language | Injection regression test; search is still linear |
| Stored XSS | Recipe data rendered with textContent, no dynamic HTML; fixed SVG; strict CSP; print export uses text nodes and PNG uses Canvas | Source reviewed; injection strings tested through API; browser execution not verified |
| Malicious files | Browser signature+decode+JPEG conversion; server checks size/signature/structure/dimensions; production requires decoder/re-encoder | Fake image/oversized tests; mocked production codec contract only; local checks cannot guarantee valid pixels |
| Private media | Random keys, no user path control, private R2, status checked each read, pending requires admin, rejected always denied | Cover/step approval and rejection tests |
| Unauthorized moderation | Bearer token, minimum production length, HMAC verification, no persisted browser token, no caching | Missing/wrong token tests; shared token cannot identify individual moderators |
| CSRF | SameSite=Strict, cross-origin writes rejected, Sec-Fetch-Site check, no permissive CORS | Origin and fetch-site tests; direct non-browser clients allowed |
| Cookie tampering | HMAC-signed UUID, HttpOnly, SameSite=Strict, Secure in production, valid cookie needed for voting/reporting | Forged cookie rejected; deletion/new browsers still bypass identity |
| Resource abuse | Body max 4 MiB, vote JSON 1 KiB, translation JSON 96 KiB, per-field/array/file limits, 3 submissions/30 writes/30 admin/240 reads per minute per IP | Oversized body, malformed fields, mocked rate-limit responses; Cloudflare limits approximate/location-specific |
| Clickjacking / MIME sniffing | Frame denial, nosniff, restrictive CSP, same-origin resource policy, referrer policy, HSTS in production | Header assertions; real edge verification pending |
| Promotion / inappropriate media | User reports and moderator removal; no pre-publication content screening | Report-only workflow tests; no automatic detection of abuse or unsafe recipes |
| Migration | Preserve old recipes/votes/reports, foreign-key check, cover default | SQLite migration regression test, remote D1 not verified |
| Secrets | No production defaults, require independent 32+ character secrets, local server loopback, .env ignored | Source review; staging configuration required |

## Residual risks (launch priorities)

**High:** all valid submissions are now public immediately, including potentially inappropriate images, spam, promotions or harmful cooking instructions. Binary image validation does not assess image content. Human moderation, reporting, a removal process and staffing are required; consider abuse challenges and prompt escalation before public launch. No automatic duplicate or promotional-text screening.

**High:** production image codec not tested against a real binding; legacy files are not automatically sanitized. Before launch verify actual decoding and metadata removal, malformed files, 16-image submissions and transformation cost. Local JPEG checks are structural only. Do not expose the development server.

**High:** anonymous cookie resetting, IP rotation and botnets can evade approximate edge rate limits; shared IPs can be throttled unfairly. Add platform WAF / challenge if abuse warrants it, consider a hard global budget or quota, and monitor costs. Signed identities are not accounts. Old unsigned cookie identities cannot be migrated safely.

**Medium:** shared moderator token provides no individual accountability, MFA or audit trail. Restrict access, rotate secrets, and consider Cloudflare Access/individual identities for a team. Reported recipes remain visible until reviewed; this prevents report-driven takedowns but means serious reports require prompt action.

**Medium:** R2 and D1 are not atomic together. Failed inserts attempt cleanup; failed deletions can leave inaccessible orphan objects. Set retention and periodic orphan cleanup, backups and restoration procedures. No automatic cleanup job included. Rejection retains text in DB until a retention policy is defined.

**Medium:** performance is not load-tested. Query and result size are bounded, but SQL substring search/ranking scans and image-heavy exports can be expensive at scale. Cost alerts, load testing and a maximum catalogue/traffic strategy before growth.

**Medium:** user-provided original images can be expensive to decode in the browser, even with a 30 MiB encoded-size limit; test mobile memory and unsupported HEIC. Export data is local and can remain available after removal; users control downloaded files. Drawing is pointer-based; a non-drawing alternative is available.

## Test run

`npm test` — 8 suites passed (Node 22.16.0). Suites cover moderation, image isolation, multilingual search, votes, reports, validation, ranking, pagination, mocked production decoder, report-only moderation, Bulgarian, covers, signed cookies, throttling, cross-origin denial, auth, headers, limits, injection migration preservation, category validation, AND/OR ingredient filters, community translation limits, cross-origin rejection and moderation isolation. `node --check` passed for all frontend/backend JS files. Local HTTP response confirmed. Direct browser navigation blocked. Actual deployment not attempted. No runtime npm dependencies to audit; the Node runtime and deployment-only Wrangler should be kept updated.

## v0.4 translation-specific risks

Translations use the existing signed identity and submission rate limit; bounded JSON, fixed field counts, bound SQL and an atomic unique index prevent overwriting and copying image ownership from client data. No machine translation or external calls. Translation text is untrusted: the original author's name is preserved, translator credited, and the original always accessible via the version dialog. There is no verification of contributor identity, language or semantic equivalence; incorrect translations and allergens/quantity changes can be harmful. Report-only moderation means a bad translation can remain public until removed. First-come language slots can be occupied by malicious contributors; moderators can reject a version and free the slot. There is no anonymous edit or community consensus mechanism. Source removal hides versions and deletes original media; rejected translations retain text for moderation/retention. Legacy uncategorized data is not automatically categorized.

Export uses native print and bounded Canvas, avoiding HTML download and PDF dependencies. Browser/OS fonts, mobile memory limits, download and native print-dialog behaviour need real-device testing.
