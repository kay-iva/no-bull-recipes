# no-bull recipes. — v0.4.1 QA questionnaire

Test the hotfix on a private Cloudflare Worker using disposable recipes. Local testing is useful for a baseline, but mark cloud-only checks N/T until staging is available. Do not share admin tokens, secrets, or real personal information in results.

## Test environment

- Tester:
- Date / version:
- Environment (local / staging):
- Desktop OS and browser:
- Phone OS and browser:
- Connection (Wi-Fi / mobile data):

Mark each result **PASS / FAIL / N/T** (not tested). Add a short note for a failure; screenshots are welcome. Repeat the main user flows on desktop and phone. No need to test every browser yourself.

## 1. First impression and usability

| ID | Test | Expected result | Result / notes |
|---|---|---|---|
| U01 | Open the homepage as a first-time visitor | Find, Share and I have ingredients are equally obvious; explore/scroll hint is clear | |
| U02 | Try all three primary actions | Each takes you to the intended form or search area | |
| U03 | Use a narrow phone screen | No horizontal overflow, clipped labels or overlapping controls | |
| U04 | Open and close recipe, publishing and translation dialogs | X closes them; content remains usable; keyboard focus behaves reasonably | |
| U05 | Switch EN, DE, JA and BG | UI changes consistently; long labels and non-Latin text fit | |
| U06 | Switch dark/light mode, then reload | Preference persists; text is readable; doodles invert but photos do not | |
| U07 | Click Buy us a coffee | Visible without dominating header; correct Ko-fi profile opens in a new tab; no payment required | |
| U08 | Navigate with Tab/Shift+Tab and keyboard | Visible focus; main actions and forms usable without mouse | |

## 2. Publishing and media

| ID | Test | Expected result | Result / notes |
|---|---|---|---|
| P01 | Open publishing form and omit language or required fields | Clear validation; incomplete recipe cannot publish | |
| P02 | Set Japanese interface, select German recipe language and publish German content | Recipe is listed as German, not Japanese | |
| P03 | Publish one simple recipe in each supported language | All valid recipes appear immediately, without an account or approval | |
| P04 | Add/remove ingredients, steps, tags and several categories | Simple input flow; saved order/content correct | |
| P05 | Enter a short cooking note; attempt more than 180 characters | Note is saved correctly; length limit enforced | |
| P06 | Publish with default visuals | Cover doodle appears; steps have no image by default | |
| P07 | Change cover and step images between none, doodle, upload and drawing | Selected option persists; touch drawing and clear function work | |
| P08 | Upload a large ordinary JPEG/PNG/WebP under 30 MiB | Upload completes; resulting JPEG is at most 250 KiB and longest edge at most 1200 px | |
| P09 | Try a text file renamed .jpg, corrupt image or unsupported HEIC | Rejected gracefully, no broken public image | |
| P10 | Try a long recipe with many images (up to 16 including cover) | Either publishes correctly or gives a clear size/limit error; no frozen UI or partial public recipe | |

## 3. Finding recipes

Use test recipes A: rice + garlic + eggs; B: rice + garlic; C: eggs only. Give them distinct titles, categories and tags. Extra ingredients are fine.

| ID | Test | Expected result | Result / notes |
|---|---|---|---|
| S01 | Search by title, tag, ingredient, instruction and note | Each finds the appropriate test recipe | |
| S02 | Search for rice, garlic, eggs using AND | A only (among the fixtures) | |
| S03 | Repeat using OR | A, B and C (among the fixtures) | |
| S04 | Combine ingredient search with language/category filters | Only results satisfying all active filters appear | |
| S05 | Clear pantry search; search a nonexistent ingredient | Filters reset correctly; empty results are clear | |
| S06 | Switch newest/best and browse additional pages if available | Correct order; no repeated/missing entries | |
| S07 | Open a shared recipe link in a second browser | Correct recipe opens directly | |

## 4. Community translations

| ID | Test | Expected result | Result / notes |
|---|---|---|---|
| T01 | Translate a test recipe manually from German into English | Source text is visible; translator can enter every field; no machine translation | |
| T02 | Publish translation and switch between original and translation | Original author and translator credited; shared images intact | |
| T03 | Search English translation text with English recipe filter | English version is found; original remains accessible | |
| T04 | Attempt a second active translation for the same language | Duplicate blocked or no longer offered; original unchanged | |
| T05 | Report a translation, then remove it as moderator | Translation disappears; original, other versions and images remain | |
| T06 | Remove a disposable original with a translation | Original and its public translations disappear; direct media links no longer serve removed images | |

## 5. Voting, reporting and moderation

| ID | Test | Expected result | Result / notes |
|---|---|---|---|
| M01 | Upvote, downvote and change vote; reload | Score reflects one current vote per browser identity, not repeated increments | |
| M02 | Open a second browser/profile and vote | Separate anonymous identity works | |
| M03 | Report a test recipe as promotion | Recipe stays visible and enters moderator queue | |
| M04 | Open moderation with wrong/missing token, then correct token | Unauthorized access denied; valid staging token works | |
| M05 | Dismiss one report and remove another test recipe | Dismissed recipe remains; removed recipe and its public media inaccessible | |

## 6. Downloads

| ID | Test | Expected result | Result / notes |
|---|---|---|---|
| E01 | Download PNG of a recipe with cover and step photo | Actual PNG opens offline; title, ingredients, steps, images, attribution and note intact | |
| E02 | Print / Save as PDF | Native print dialog opens; PDF can be saved; A4 page breaks and images are sensible | |
| E03 | Export Japanese and Bulgarian versions (also check English/German) | Characters are legible, with no missing glyphs or clipping | |
| E04 | Export a long, image-heavy recipe on phone | No crash; PNG readable and PDF paginated; dark mode exports use white background | |

## 7. Cloudflare staging — technical checks (developer)

These complement manual QA; do not mark PASS solely because the local version works. Use only our own protected staging environment, small controlled requests and disposable content.

| ID | Test | Expected result | Result / notes |
|---|---|---|---|
| C01 | Open staging signed out / incognito without permission | Cloudflare Access denies access to all Worker URLs, including previews | |
| C02 | Verify real D1 binding and all five migrations | Publish/read/translate/report works; test data persists after redeploy | |
| C03 | Verify R2 bucket configuration and real Images binding | Bucket private; actual stored image decoded/re-encoded to JPEG; metadata stripped and malformed input rejected | |
| C04 | Verify production secrets and cookies in DevTools | Independent strong admin/voter secrets; signed voter cookie HttpOnly, Secure, SameSite=Strict; no secrets exposed in client code/logs | |
| C05 | Verify response headers and security rejection | CSP, nosniff, frame protections and origin checks work; harmless injection strings display as text | |
| C06 | Submit a few disposable recipes rapidly | Configured submission throttling returns 429 when exceeded; UI handles error; note approximate edge limits | |
| C07 | Check DevTools console/network and Cloudflare logs | No unexplained exceptions, failed assets, CSP violations or recurring 5xx errors | |
| C08 | Check actual usage/costs, backup/restore and orphan cleanup plan | Limits understood, alerts configured where supported, test restore successful | |
| C09 | Run npm test and a Lighthouse mobile/desktop audit | All automated suites pass; record accessibility/performance findings, not just the score | |

## 8. User feedback

1. Could you understand the homepage without instructions?
2. How easy was finding a recipe? (1–5)
3. How easy was publishing a recipe? (1–5)
4. Did the ingredient search work the way you expected?
5. Were translation, export and reporting easy to discover?
6. Did the Ko-fi link feel visible but not intrusive?
7. What felt slow, confusing, broken or unnecessary?
8. Would you use the website again? Why / why not?
9. What is the single most important improvement before launch?

## Bug report template

- Test ID:
- Severity (blocker / major / minor / cosmetic):
- Device, OS, browser, environment:
- Steps to reproduce:
- Expected:
- Actual:
- Screenshot / console error (redact secrets and personal data):

## Release decision

- [ ] All critical flows tested on desktop and phone.
- [ ] No blockers or major security/data-loss bugs outstanding.
- [ ] Live Cloudflare integrations verified.
- [ ] Remaining minor findings recorded.
- [ ] Before public beta: legal/privacy/content policy, reporting and moderator coverage, backup/restore, cost/abuse controls addressed separately.

Testing is not a security certification. A successful local test does not verify real Cloudflare image processing, distributed abuse protection or browser compatibility.
