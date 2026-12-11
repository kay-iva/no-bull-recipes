<div align="center">

# no-bull recipes.

**Just recipes.**

No stories. No ads. Just good food.

`v0.4.1` · `Zero runtime dependencies` · `EN / DE / JA / BG`

[Features](#features) · [Getting started](#getting-started) · [Deployment](#deployment) · [Documentation](#documentation)

</div>

---

## Why?

Finding a recipe shouldn't mean scrolling through someone's life story, closing pop-ups or signing up for an account.

**no-bull recipes.** is a community cookbook built around three simple things: finding something to cook, sharing something worth cooking, and making something with the ingredients you already have.

No accounts. No brand promotions. No unnecessary complexity.

## Features

| | |
| :--- | :--- |
| **Find** | Search titles, ingredients, tags and recipe content. Filter by language and category. |
| **Share** | Publish structured recipes with a name, ingredients, instructions and an optional short cooking note. |
| **Cook with what you have** | Search for multiple ingredients using all (AND) or any (OR) matching. |
| **Make it yours** | Choose a cover doodle, upload a photo or draw your own illustration. Step images are optional. |
| **Keep it** | Download a PNG recipe card or print/save as PDF through your browser. |
| **Translate** | Contribute human-written translations linked to the original. No machine translation. |
| **Vote & report** | Upvote, downvote and report content without creating an account. |
| **Switch the lights** | Mobile-first monochrome design with light and dark modes. |

Available in **English · Deutsch · 日本語 · Български**. Interface language and recipe language are independent.

## Getting started

**Requires Node.js 22.13+** (Node.js 24 LTS recommended).

From the repository root:

```sh
npm run dev
```

Open **[localhost:8787](http://localhost:8787)**.

No `npm install`, build step or external service accounts needed for local development. The local database, image storage and voting secret are created automatically in `.data/`.

### Commands

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start the local development server |
| `npm test` | Run automated regression tests |
| `npm run cf:dev` | Run the Cloudflare development environment |
| `npm run cf:migrate` | Apply remote D1 database migrations |
| `npm run deploy` | Deploy to Cloudflare Workers |

Cloudflare commands use Wrangler via `npx` and require the appropriate configuration. The regular local server does not.

### Local configuration

An optional `.env` file can override the local settings:

```dotenv
PORT=8787
ADMIN_TOKEN=local-admin-change-me
```

Access the moderation dashboard through **Moderation** in the footer. The example token is for local development only. Valid recipes publish immediately; reported items enter the moderator queue without being automatically hidden. Older pending submissions still need a one-time approval.

To enable the **Buy us a coffee** button, set your Ko-fi username in [`public/config.js`](public/config.js):

```js
export const kofi = 'your-username';
```

Leave it empty to hide the button. No payment SDK or API key is required.

## Built to stay simple

| Layer | Technology |
| :--- | :--- |
| Frontend | HTML, CSS, vanilla JavaScript |
| Backend | Cloudflare Workers |
| Database | SQLite locally · Cloudflare D1 in production |
| Images | Local filesystem · private Cloudflare R2 + Images in production |
| Testing | Native Node.js test runner |
| Runtime dependencies | **0** |

One codebase. No frontend framework, ORM or build pipeline.

```text
public/          Interface, styles, translations and image/export tools
src/             Worker API, security helpers and local server
migrations/      SQL database schema and upgrades
tests/           Automated regression tests
wrangler.jsonc   Cloudflare bindings and deployment configuration
```

## Deployment

Cloudflare Workers hosts both the frontend and API. Production requires D1, private R2, Images, rate-limit bindings and independently generated `ADMIN_TOKEN` and `VOTER_SECRET` secrets.

Follow the [deployment guide](DEPLOYMENT.md) to provision resources, replace the placeholder database ID, apply all five migrations and configure secrets. Start with a protected staging environment before opening public access.

**Current status:** feature-complete MVP, preparing for private staging. Automated regression tests have passed; real Cloudflare integrations, browser/device behaviour and export verification remain launch gates. See the [pre-deployment checklist](PRE_DEPLOYMENT.md) and [security audit](SECURITY_AUDIT.md).

Never expose the local development server publicly or commit `.env`, `.dev.vars` or `.data/`.

### Upgrading an existing installation

Back up `.data/` and preserve your customised `public/config.js` before replacing the source files. Local startup applies missing migrations automatically. Apply remote migrations before deploying an upgraded Worker.

Existing recipes, votes and images are preserved; older recipes remain uncategorised. Legacy images are not automatically re-encoded. Keep the existing valid `.data/voter-secret` to preserve signed voting identities. If the file is missing or invalid, startup regenerates it, invalidating old cookies without deleting stored votes. Old unsigned cookies cannot be migrated safely.

## Documentation

| Document | Contents |
| :--- | :--- |
| [Architecture](ARCHITECTURE.md) | Data model, API and technical decisions |
| [Deployment](DEPLOYMENT.md) | Cloudflare setup and staging checks |
| [Security audit](SECURITY_AUDIT.md) | Implemented controls, test coverage and remaining risks |
| [Pre-deployment checklist](PRE_DEPLOYMENT.md) | Requirements before public launch |
| [Changelog](CHANGELOG.md) | Version history and improvements |

---

<div align="center">

**Made for cooking, not scrolling.**

</div>
