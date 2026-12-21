# Family Budget beta completion — December 4, 2026

## Current Android update

**December 20, 2026:** [Android beta 12](https://github.com/atashVibe/DailyBudgetApp/releases/tag/android-beta-category-spending-v12) delivered Category Spending through PR #42 (CI `50720324384`, Pages `50721617279`). It preserves the package/certificate and Back fix, passed 16 KB alignment and isolated Android startup checks, and its public APK download was verified by size/SHA-256. The owner previously installed [beta 9](https://github.com/atashVibe/DailyBudgetApp/releases/tag/android-beta-back-v9) and confirmed that Back works, closing that reported regression. Report acceptance on the owner's phone remains distinct from build/emulator evidence.

The owner prioritized reports before Play preparation. The next approved update adds Category Spending's All budget areas dropdown and Business Tax Summary with a shared preview and private PDF from the existing API. The approved backend-only font helper and licensed fonts preserve non-English labels; existing financial records and budget calculations are unchanged. See [the reports plan](REPORTS_PLAN.md), implementation PR and Android releases for validation and matching APKs. Receipt Package and CSV Export remain separate next steps. The unsubmitted production candidate (version code 10) was canceled; no Play release was created. Purchasing and other deferred features remain unchanged.

### Previous Google account-selection checkpoint — December 4, 2026

The version-3 handoff below is historical and superseded by beta 9 above. Account-chooser acceptance remains separate from the newly confirmed Back behavior.

The owner installed the first signed APK and reported that Google reused its
previous account after app sign-out. Source `d1695ae` fixes both missing Google
session cleanup on normal sign-out and account selection on explicit native login.
Install the version-code-3 update linked in [Android beta instructions](ANDROID_BETA.md).
This is pending fresh phone verification; the original APK's startup check did not
test the Google account chooser. Other acceptance rows below remain open.

The owner authorized completing the project. The existing finish-fast roadmap sets
the next finish line at a stable private beta, with Android first. Apple-specific
work remained deferred at that checkpoint; the owner's later report-priority instruction is recorded above. No new payment activation is inferred.

## Published and verified

- Family Budget branding and the existing installation/backend identifiers are preserved.
- Independent Daily Expenses allowance, monthly rollover, consolidated area totals,
  optional income and financial warnings are published through PR #32, merge
  `842f8a2d3a54c0277de853589baca23f8d755f03`.
- Exact-head verification run `47218904037` passed finance, types, backend tests,
  Auth/Firestore/Storage integration, finance component checks and the existing
  account/invitation/receipt/recurring/static-startup browser suites.
- Pages run `47296872421` succeeded. The public mobile login and served bundle
  `entry-a58faef1359033758ecb5ad1af60e3e4.js` were checked after publication.
- Java 21 is installed with Android Studio at
  `C:\Program Files\Android\Android Studio\jbr`; it was absent from the shell's PATH,
  rather than absent from the machine. Local Firebase demo emulators now run with it.
- Android JavaScript/Hermes export of the current app succeeded. This is a bundle
  check, not a signed APK/AAB, Play upload or physical-device test.
- Signed Android preview build `d7c9aa8b-f9df-43c6-be62-9163e7a42e38` finished from
  `803ab5c`. The APK signature matches the existing Firebase registration, its
  launcher label is Family Budget, target API is 36, and ZIP/64-bit ELF 16 KB
  alignment checks pass. See [artifact and installation](ANDROID_BETA.md).
- The signed APK installs and opens its login/public pages in an isolated Android
  16/API 36.1 emulator without app runtime error logs. A signed-out cold reopen
  passes. These are native startup checks; physical/signed-in flows remain pending.

## Published backend milestone: deletion attribution

The prior client cleanup could only remove financial attribution from current
families. The authenticated deletion backend now performs cleanup of the deleting
UID's creator/author fields across current and former families, keeping financial
records, categories, custom areas, notes and other members' identities.

The server uses the authenticated UID, ignores supplied target IDs, and reads the
verified email from Admin Auth. Only a verified email can erase invitations
addressed to that recipient. Transactions recheck current ownership and process
bounded chunks; retries are idempotent. Receipt preservation/sole-member deletion,
recurring cleanup, billing bindings and the existing user-confirmation flow remain.

Changes: `functions/src/personal-attribution.mjs`, `functions/src/service.mjs`,
and `tests/receipts.integration.test.mjs`. Focused local emulator checks cover
former-family preservation, verified-email ownership, spoofed target IDs,
multi-chunk cleanup, ownership changes, retries and receipt drafts. All six focused
cases and full CI `47302764240` passed. Only `receiptsApi` in `us-west1` was deployed
from `9bb456174234ed250c392d07672e61cc79b86a81`; PR #33 merged as `3469229`.
Both the existing Cloud Functions URL and Cloud Run URL reject anonymous access
and anonymous cleanup probes with the expected application JSON 401. No production
cleanup request or financial migration was executed. The existing non-secret SMTP
parameters were preserved locally in an ignored dotenv file; no password secret
was accessed or reset. Public privacy/deletion wording is updated after this
backend deployment, with a separate policy date rather than changing Terms' date.

## Access needed to finish release work

1. Firebase owner authentication is verified, including the three existing
   registered apps in `dailybudget-35c26`. The official Firebase plugin is installed;
   an incomplete npm package cache was preserved and replaced, and CLI 15.38.1 is
   working. Plugin tools had not appeared in the current chat, so CLI access was
   used. The ChatGPT/Firebase accounts can be different. Never request credentials.
2. The existing Expo owner `atashvibe` is signed in. Android preview build
   `d7c9aa8b-f9df-43c6-be62-9163e7a42e38` uses the existing signing key with frozen
   credentials. See [build and phone acceptance steps](ANDROID_BETA.md). Preserve Expo
   project `ea0aacef-0a9f-4e46-b0a1-54b8317cc95b` and package
   `com.atashvibe.dailybudget`.
3. Play Console access and actual store-account status must be inspected before
   claiming internal distribution, production access or a public release.

## Remaining acceptance work

- Verified the STANDARD `(default)` database and READY managed backup copies in
  `us-west2`, including snapshot `2026-12-03T15:54:41.916848Z`. An isolated restore
  completed successfully; aggregate counts were readable by the owner, anonymous
  reads returned 403, and the temporary database was removed. Receipt-original
  recovery, effective access controls and actual notification delivery remain open.
  Preserve the existing daily/14-day database schedule and USD 10 budget; do not
  create duplicates from stale unchecked roadmap entries.
- Receipt API cleanup is deployed after exact-head CI. The separate invitation API
  was deployed from published source `9e7f65a` for Family Budget sender/subject
  branding, preserving SMTP parameters/password secret. Both invitation URLs reject
  anonymous sending with application JSON 401; no real email was sent.
- The signed direct-install Android beta APK is ready. Record real
  login/reopen, two-member sharing, receipts, recurring posting with devices closed,
  editing and account-deletion results using spare accounts and test data.
- Prepare the store listing and declarations from the actual tested build and
  account configuration. Keep purchasing disabled until actual store configuration
  and sandbox/device lifecycle evidence exist. No fabricated purchase/tester evidence.

This file records current evidence. Historical roadmap checkboxes are not proof of
current cloud/device state, and an attempted action is not marked complete.
