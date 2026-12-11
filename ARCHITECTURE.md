# Architecture — v0.4

No framework, build step, ORM, account system, third-party frontend scripts or runtime npm dependencies. Browser-native DOM, Fetch, Canvas, SVG and CSS. Node 22+ provides the local HTTP/SQLite adapter. Cloudflare Workers runs the shared API with D1 (SQL), private R2 (JPEGs), Images (trusted server-side decoding) and rate-limit bindings.

## Structure

`public/` — app.js (UI), images.js (compression and drawing), doodles.js (original static SVG paths), export.js (PNG / native print), catalog.js (shared categories/languages), i18n.js (four languages), config.js (Ko-fi), index.html and style.css. `src/worker.js` — API and validation. `src/security.js` — signing, auth, headers, rate limits. `src/local.js` — development adapter. `migrations/` — ordered schema changes. `tests/` — Node test runner; no extra packages.

## Model

Recipes: UUID, title, author, language (en/de/ja/bg), tags, ingredients, steps, cover, servings, minutes, note, search strings, status, timestamps, legacy review reasons, category IDs, parent and translator. Tags, ingredients, steps, cover and categories are JSON. New recipes must choose at least one allowlisted category and an explicit language. Existing categories default to an empty list. Cover defaults to `{visual:"doodle",image:null}`. Step defaults to `none`. Visual types: none, doodle, draw, photo. Empty custom drawings fall back to built-in doodle. Uploaded images use generated R2 keys `UUID/cover` or `UUID/0` through `UUID/14`; user filenames and MIME declarations never set paths or response types. Old structured ingredients remain readable.

Votes and reports use `(recipe, voter)` as primary key. Signed random voter cookie, not an account. Deleting cookies or using multiple clients can still create identities; rate limits mitigate, not solve this. Reports are deduplicated per signed identity. No personal profile or IP database.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | /api/recipes | Feed/search; issues signed voter cookie if needed |
| POST | /api/recipes | Multipart `recipe` JSON, `cover`, `photo0`…`photo14` |
| GET | /api/recipes/:id | Approved recipe |
| GET | /api/recipes/:id/translations | Original plus available versions |
| POST | /api/recipes/:id/translations | Human-translated text, signed cookie, submission rate limit |
| POST | /api/recipes/:id/vote | `{value:-1/0/1}`; signed cookie |
| POST | /api/recipes/:id/report | Report; signed cookie |
| GET | /api/images/:id/:index | JPEG, approved or pending with admin bearer; index may be cover |
| GET | /api/admin/queue | Bearer-protected queue, up to 25 legacy pending + 25 reported |
| POST | /api/admin/:id/approve | Publish pending recipe |
| POST | /api/admin/:id/reject | Reject/unpublish; originals remove all translations and their own images; translations never delete shared media |
| POST | /api/admin/:id/dismiss | Clear reports |

Search: NFKC + lowercase; all whitespace-delimited tokens must occur in combined title/tags/ingredients/instructions/note; `#tag` means exact tag. Language and category filters optional; `ingredients` accepts comma/semicolon/Japanese comma/newline-separated phrases (max 8 terms, 150 chars in the UI). `match=all` (default) combines them with AND; `match=any` with OR. Only ingredient strings match. No cross-language synonyms or inference. ranking is votes plus a small decaying freshness bonus, or newest. 20 per page. Bound SQL inputs; no FTS complexity. Substring search and offset pagination are suitable for small catalogues, not a large search engine.

## Review

All valid new recipes publish immediately. Binary image validation, request limits, authentication and other security controls remain enforced. Only user reports add new recipes to the moderation queue. Legacy pending submissions remain available for one-time approval. Reports do not hide recipes; moderators may dismiss reports or remove a recipe. No automatic semantic or food-safety review is performed.

## Media / export

Client checks file signatures and decodes JPEG/PNG/WebP; resizes longest edge to 1200 px and encodes JPEG <=250 KiB. Original <=30 MiB, HEIC unsupported. Server independently checks size, format and dimensions; production re-encodes with Images binding, local only checks JPEG structure. Cover + 15 steps fit a bounded 4 MiB multipart request. User-uploaded media stays private until approved. Built-in SVG is trusted fixed code, not user SVG. Dark mode uses CSS currentColor and inversion for user sketches only. PNG uses Canvas with fixed fonts, safe text drawing, and original media; output scales down for long recipes to a roughly 12-million-pixel/16,000-pixel-height budget. PDF uses browser-native print with safe DOM text and A4 print CSS. Export headings follow the recipe language, not the interface. System fonts must support the relevant script. No extra libraries.

## Community translations

A translation is an approved recipe row linked to its original by `parent`. Original authorship is retained; translator gets separate credit. One active translation per target language is enforced by a partial unique index. A new submission cannot overwrite an existing version. The popup shows available versions and original text next to each required translation field. The server requires matching counts of ingredients, steps and tags, and preserves times, servings, categories and image keys. The original source is always used (no translation-of-translation chains). It cannot verify the meaning, quantities or safety of a translation. All versions appear in search and can be filtered by their actual selected language. Reports and votes attach to the individual version. Removing an original also hides all versions; removing a translation alone leaves the original and its images intact. A removed translation can be replaced by a new contributor.
