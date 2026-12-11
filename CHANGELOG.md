# v0.4.1 hotfix

- Recover missing, blank or too-short local voter signing secrets automatically; preserve existing valid secrets across restarts. Production secret requirements unchanged.
- Move Ko-fi into a visible, compact header link with a coffee icon and localized text, without adding scripts or tracking.
- Add local startup regression tests. This is a targeted hotfix, not the full planned QA release.

# v0.4

- Three equal homepage actions (find/share/pantry), compact filters, explore jump.
- Explicit recipe language selection, no automatic inference. New recipes require one or more category IDs; all four UI languages have translated category labels.
- Pantry query matches comma-separated ingredient terms using AND/OR. Combined language/category/text filters.
- Community translation dialog, source text, separate translator credit, one active version per language, version navigation and report-only moderation. No machine translation.
- Native PNG export and A4 Print / Save PDF; removed HTML download.
- Migration 0005 adds categories and linked recipe versions, preserving all previous rows.
- New API regression suite covers translation abuse, moderation isolation, categories and ingredient matching. Eight suites pass. Browser navigation is still blocked by the environment.

# v0.3.1

- Publish all valid submissions immediately, including photos and drawings. Only reports add new submissions to moderation.
- Existing pending recipes remain private until manually approved; no schema migration or data reset required.
- Preserve upload validation, rate limits, authentication and other security controls.
- Update regression tests and security documentation for report-only moderation.

# v0.3

- Bulgarian interface and DB language support (migration 0003).
- Dark mode follows system preference unless overridden, remembered locally. Original fixed SVG line art follows text color; custom sketches invert, photographs do not.
- Configurable Ko-fi link (hidden until username configured).
- Separate title cover (default built-in doodle) and step illustrations (default none), both with built-in, draw, photo and none options. Cover migration 0004 preserves existing recipes and image references.
- Downloadable, self-contained, print-friendly HTML recipe with cover and step images.
- Automatic screening with moderation queue for flagged text, duplicates, user images and reports. Reports do not automatically unpublish. Reject removes images; pending media requires moderator credentials.
- Signed anonymous identity, per-IP edge rate limits, strong production token/secret requirements, body limits, prepared SQL, security headers, origin checks and production image decoder. Local development remains loopback-only.
- Tests expanded for automatic review, Bulgarian, covers, security, migration and production codec contract. Real deployed decoder and browser/device verification remain untested.
