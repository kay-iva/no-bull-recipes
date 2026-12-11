# no-bull recipes. — v0.4.1 hotfix

Just recipes. No stories, no ads, no nonsense. Plain HTML, CSS and JavaScript; SQLite locally, Cloudflare Workers/D1/R2 in production. Zero runtime dependencies.

## Run

Node.js 22.13+ (24 LTS recommended):

```sh
npm run dev
npm test
```

Open http://localhost:8787. No install or external accounts needed. The local server binds to loopback only; data is stored in `.data/`. The default local moderation token is `local-admin-change-me`. Never use it in production. To override, set `ADMIN_TOKEN` and optionally `PORT` in `.env`.

The local voter signing secret is generated automatically in `.data/voter-secret`; `.env` is optional. Startup repairs blank or too-short secret files. This replaces old anonymous cookies, but does not delete recipes or votes. Keep the valid secret when backing up `.data/`.

## Features

- English, German, Japanese and Bulgarian UI and recipe-language filter. Recipe language is required independently of UI language. Volunteer translations are linked to the original and searchable like other recipes. No machine translation, API or translation costs.
- Light/dark mode with OS preference and remembered override. Doodles and drawings invert; normal photographs do not.
- Recipe cover defaults to built-in line art. Steps default to no image. Both can use a built-in doodle, your own drawing, a photo or no image.
- One input per ingredient, tags, multi-select categories, unified search, voting, reports, short note and shareable links. Three equal homepage actions: find, share, and search with ingredients you have. Pantry search accepts comma-separated terms and all (AND) or any (OR) matching.
- Report-only moderation: all valid new recipes publish immediately, including photos and drawings. Reports place published recipes in the queue without hiding them. Existing pending submissions still require a one-time approval.
- Direct PNG download (white cookbook card) and Print / Save PDF via the browser print dialog (A4, paginated). Both include images, original/translated content, attribution, tags, categories and note. No HTML download or extra dependencies.
- Ko-fi support: set `kofi` in `public/config.js` to your own Ko-fi username. The outlined coffee button appears in the header; until configured it is hidden. No payment SDK, no embedded tracking.

## Upgrade from v0.3.1 or earlier

Back up `.data/` before copying it into the new project. Local startup applies missing migrations automatically. Migration 0005 adds categories and community translation links. Existing recipes retain their content and votes and remain uncategorized (no invented category assignments). Apply the migration on staging D1 before deploying the Worker. Migrations 0003 and 0004 add Bulgarian, review reasons and covers; existing recipes get a built-in cover, and steps retain existing images. Old unsigned voter cookies are replaced; existing votes stay in the database but users cannot recover their old anonymous voting identity. Existing images are not automatically re-encoded. See SECURITY_AUDIT.md before exposing old data publicly.

## Documentation

- ARCHITECTURE.md — design, API and data model
- SECURITY_AUDIT.md — threat review, tests and remaining risks
- DEPLOYMENT.md — Cloudflare setup
- PRE_DEPLOYMENT.md — launch gates
- CHANGELOG.md — changes

The project runs locally, but production integration and real-browser/device verification remain launch gates. Do not deploy the local adapter publicly.
