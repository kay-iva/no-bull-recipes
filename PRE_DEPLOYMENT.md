# Pre-deployment checklist — v0.4

## Required before public launch

- [ ] Provision D1, private R2, Images, rate-limit bindings and two independent secrets. Apply all five migrations on staging; verify backups and recovery.
- [ ] Confirm real Cloudflare image decoding/re-encoding and metadata removal; test worst-case 16-image submission and costs. Re-encode legacy images if migrating real data.
- [ ] Test Chrome, Firefox, Safari, iOS and Android: responsive layout, keyboard access, touch drawing, upload/compression, dark mode, multilingual UI, PNG download, print-to-PDF in all four languages, pantry search, category controls and community translation popup. Browser verification was blocked in the current environment.
- [ ] Exercise deployed auth, rate limits, cross-origin rejection and headers. Configure WAF/abuse controls and spending alerts; edge limits are approximate, not global quotas. Consider challenge on suspicious submission traffic.
- [ ] Establish moderator coverage and escalation, content policy, food-safety/illegal-content reporting, image rights, privacy/cookie notice, contact/removal channel and applicable legal disclosures. New submissions are public before content review; ensure prompt handling of serious reports. Include mistranslations in the moderation policy, particularly allergens, temperatures and quantities.
- [ ] Define retention, cleanup of orphaned/failed deletion objects, backups, restore drill and error monitoring. Keep R2 private.
- [ ] Set Ko-fi username, if desired; test external link. Add domain/HTTPS and initial recipes in four languages.

## Later if justified

- Per-moderator accounts / Access and decision audit trail if multiple moderators; stronger voting abuse controls, report reasons and bulk actions if volume warrants them.
- HEIC, improved alt text and drawing undo if user feedback warrants them. Search indexing and cursor pagination only if catalogue size requires them.

- [ ] Verify a removed translation does not delete original images; remove an original and confirm all language versions disappear on real D1. Test concurrent translation submissions and long image-heavy exports on phones.
