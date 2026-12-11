# Cloudflare deployment — v0.4

Local development needs only Node. Production requires Workers, D1, private R2, Images and rate-limit bindings. Current binding documentation: https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/ and https://developers.cloudflare.com/images/optimization/binding/. Wrangler 4.36+ is required for rate limits. Check pricing and account-specific limits before opening public access; do not assume all services are free.

## Staging first

1. `npx wrangler@4 login`
2. `npx wrangler@4 d1 create no-bull-recipes` — put returned ID in `wrangler.jsonc`.
3. `npx wrangler@4 r2 bucket create no-bull-recipes-images` — keep bucket private, no public dev URL/custom domain.
4. Enable Cloudflare Images and verify `IMAGE_CODEC` binding. Use unique rate-limit namespace IDs for this application in your account (the config contains sample IDs).
5. Back up any existing database and images. Apply migrations `npm run cf:migrate` (0001–0004). Verify data and foreign keys.
6. Generate two separate strong random secrets, e.g. `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` twice. Store with `npx wrangler@4 secret put ADMIN_TOKEN` and `npx wrangler@4 secret put VOTER_SECRET`. Never put production secrets in config or JS. Rotating VOTER_SECRET invalidates old anonymous cookies; rotating ADMIN_TOKEN invalidates moderator access.
7. Optional: set `kofi` in `public/config.js` to your username. No secret needed.
8. `npm run deploy`. Use a staging URL protected from public traffic until the checks below pass. Never deploy `src/local.js`.

## Staging checks

- Real Images binding: malformed JPEG, fake MIME, EXIF removal, dimension/size enforcement, custom cover plus 15 step photos, denied pending/rejected access. Ensure outputs are actually decoded, sanitized and stored as JPEG. Re-encode legacy objects before public availability.
- Verify deployed rate limits, secure cookie flags, origin checks, CSP, moderation authentication and denied unconfigured submissions. Edge rate limits are approximate per location; they are not hard spending caps. Set budget alerts, request/WAF limits, and consider Turnstile for abuse. Verify admin Access configuration if added (do not block moderator preview images).
- Test real browsers and mobile devices, export including all images, all four translations, dark mode and drawing. The current environment blocked browser navigation.
- Decide moderation coverage, removal contact, privacy/cookie notice, content rules and rights; review jurisdiction-specific requirements. Define cleanup and backup schedule, test restoration. Restrict moderators and use a strong token; individual identities/audit logs are not yet implemented.
- Add your domain and HTTPS. Check Cloudflare limits, costs, logs, alerts. See PRE_DEPLOYMENT.md and SECURITY_AUDIT.md for remaining launch gates.

## v0.4 upgrade

Apply migration `0005_community.sql` with the usual D1 migration command before deploying v0.4. Back up D1 and R2 first. No additional bindings, secrets, translation APIs or npm dependencies. Verify community translations, category/ingredient search, PNG download and native PDF printing on staging.
