# Family Budget Project Log

## Approved dashboard simplification and tracking start — December 4, 2026

Inspected source and field-name-only live configuration before changing anything;
no budget tracking-start field existed, only family creation timestamps. Owner
approved the preview layout and one shared admin-confirmed date, and chose earned-
through-today yearly allowance. Later screenshot explicitly preserves New entry
and Recent entries; their design is retained, with responsive Amount fitting only.
Overview is reduced to allowance/bar/status, Entry and Recent follow, then financial
summary receives the old Budget/Spent/Daily Budget and extra information. One
selector drives both cards. Tracking never predates confirmation's chosen date;
old transactions and calendar-period overall totals remain intact. No production
date is auto-assigned. See [implementation and requested verification](DASHBOARD_SIMPLIFICATION.md).
Local finance/types/lint, 15 rules tests, three real dashboard checks and static
auth checks pass; full CI/publication/new signed Android build remain release gates.

## Android Google account selection — December 4, 2026

Owner installed the signed beta and reported Google automatically reusing the
previous account after sign-out. Normal SignOutConfirmation called Firebase only,
while native login ignored its choose-account argument. Native explicit login
now clears Google's selected account before prompting; normal and invitation
sign-out share provider/Firebase cleanup. Failure to clear Google does not stop
Firebase sign-out, while a later login refuses a silent cached fallback. Native
cancellation is retryable without changing the app account. Same-user confirmation
and ordinary persisted-session restoration remain separate.

Seven stateful session regression tests, types, lint and diff checks pass. CI now
runs these tests with the existing account/email checks. Preview version codes now
increment automatically; source `d1695ae` is queued as version code 3 in existing
Expo build `2c7c8d39-0fdc-4575-99ae-e642090acbba`, with signing credentials frozen.
No Firebase backend/rules/provider deployment or financial rewrite is needed.
See [current build and verification boundary](ANDROID_BETA.md).

## Android access, public guidance and recovery proof — December 4, 2026

The owner completed Expo sign-in. Verified `atashvibe` and the existing project,
reused the existing Android signing key with frozen credentials, and started
preview build `d7c9aa8b-f9df-43c6-be62-9163e7a42e38` from `803ab5c`. Added the
existing public receipt API address to preview and production EAS environments;
preview was missing it and production had no configured variables. Private
credentials and payment activation were not changed. See [Android beta](ANDROID_BETA.md)
for actual artifact/emulator evidence and pending phone acceptance.

The build finished at `2026-12-04T09:44:18.515Z`; the 120,605,910-byte APK has the
expected package, Family Budget launcher label and API 36 target. Signature
verification matches Firebase's existing fingerprint. ZIP alignment and all 48
64-bit ELF-library alignment checks pass at 16 KB. The APK installs, renders native
login, reopens signed out and opens the three public information routes on an
isolated API 36.1 emulator without app runtime error logs. No signed-in or
physical-device result is inferred.

PR #34's exact-head full CI `47305972017` passed; merge `9e7f65a` published through
Pages `47307366486`. Live privacy/deletion/terms pages returned HTTP 200, showed
the revised deletion text and correct separate policy/Terms dates, fit a 390px
viewport and had no browser runtime errors. The public privacy layout was also
visually inspected. Only `familyInvitationsApi` was then deployed from `9e7f65a`
for Family Budget sender/subject branding, preserving SMTP parameters and the
existing password secret. Both invitation URLs reject anonymous sending with
application JSON 401; no email was sent.

Rechecked cloud metadata and successfully restored the December 3 managed backup
to an unused, closed temporary database. Owner aggregate queries read recovered
metadata while anonymous access returned 403. The temporary copy was removed
after completion; the live default database, backups, schedule and budget remain.
See [recovery evidence](CLOUD_READINESS.md). Independent receipt-original recovery,
delivered alerts, real phone flows and Play Console remain separate acceptance work.

## Firebase connected and attribution cleanup deployed — December 4, 2026

Owner completed Firebase sign-in. Verified access to `dailybudget-35c26` and its
three registered apps, repaired an incomplete Firebase npm cache without changing
credentials, and verified CLI 15.38.1. Six focused local emulator tests and full CI
`47302764240` passed for `9bb4561`. Dry-run validation passed after preserving only
the three existing non-secret SMTP settings in an ignored local dotenv file.
Deployed only `receiptsApi(us-west1)` successfully; no password secret, rules,
indexes or other Function were changed. Both published API entry points reject
anonymous access/cleanup requests with JSON 401; no production account was deleted.
PR #33 merged as `3469229`. Public privacy/deletion guidance now follows the deployed
behavior and dates only the changed policy. READY managed Firestore backup copies
were directly verified; isolated restore and independent original-file recovery
remain separate checks. Expo sign-in was requested for the signed Android build.

## Beta completion audit and former-family attribution cleanup — December 4, 2026

The owner gave full authorization to finish the project, using the existing stable
private-beta/Android-first target. Confirmed PR #32 merged at `842f8a2`, verification
`47218904037` and Pages `47296872421` passed, and the new live bundle/mobile login
were verified. The current source's Android Hermes export also passes; this is not
a signed native build. Found Android Studio's installed Java 21 and successfully
ran focused Auth/Firestore/Storage emulator tests locally.

Prepared trusted account-deletion cleanup for creator/author attribution across
former families, preserving shared budget records and other members' identities.
Verified-email checks protect unrelated invitation recipients; transactional
ownership rechecks, bounded chunks and retries are covered by regression tests.
Full CI and owner-authenticated receipt API deployment are the publication gates.
No production records were changed. Firebase/Expo sign-in and real-device/store
evidence remain necessary; see [current beta status](BETA_RELEASE_STATUS.md).

## Independent Daily Expenses and optional overall finances — December 3, 2026

Prepared on `codex/separate-daily-expenses` for owner-authorized deployment. Family Budget branding and
installed/backend identifiers are preserved. Daily allowance and rollover now use
the daily area's stable ID; the separate overview includes every area and optional
income, with red 90% and critical 100% warnings. Legacy daily-area adoption retains
IDs, transactions, categories and custom defaults. See [implementation, changed
files and validation](DAILY_EXPENSES_FIX.md). Publication is tracked by the feature
PR and the existing verification/Pages Actions workflows. Production records were
not accessed or modified during implementation.

## Family admin setup and Help — December 1, 2026

Added four-step new-family admin setup and searchable menu/settings Help. The owner chose expected monthly income: named sources and amounts are saved as a shared family plan without creating transactions or changing accounting. Admins confirm their daily budget and optionally create a named business area with the existing seven starter categories; settings can reopen the answers. Existing families are not auto-prompted. Setup/deferral seed Daily Life transactionally and repeated saves preserve area IDs and customized categories. See [behavior and compatibility](FAMILY_SETUP_HELP.md); final PR records exact-head CI and publication evidence. No Firebase backend deployment, schema migration, production data edits or M2 tag change is required.

## Family Budget published; static invitation startup follow-up — November 30, 2026

PR #27 merged as `0f3760c`; CI `46596697489` and Pages `46597949971` passed. Family Budget branding, wallet icons, four-step help, all-member/Admin labels and collapsed areas are published. Served bundle `entry-106c76501b2f5b39f3ce09ca2956908f.js` and all public install icons were verified.

Live checking then found a recoverable static-HTML mismatch only on direct invitation signup. `codex/signup-static-startup` applies query-specific signup state/copy after the matching initial render and adds an isolated built-static-site browser check to the existing UI runner. Local iPhone 3 and static startup 3 checks pass, including invitation reload; final CI/re-publication are recorded in its PR. Backend contracts and financial logic are unchanged.

Owner-authenticated Functions deployment for email/server branding and Google/Firebase-hosted name settings remain separate final steps; existing SMTP credentials and all project/app IDs are preserved. Do not request another database/index deployment or move the Milestone 2 tag.

## Family Budget rename and welcome guide — November 30, 2026

Active branch `codex/family-budget-branding` implements the owner's wallet icon, Family Budget display name, four-step first-use dashboard guide, all active family members with Admin labels, and collapsed budget areas. See [branding and guide behavior](FAMILY_BUDGET_BRANDING.md). App/backend identifiers and the existing public URL are preserved. The only new stored preference is optional `quickStartVersion` on the user's own profile plus a versioned local fallback; no financial/schema migration or new endpoint is needed.

The frontend can publish against existing rules/API. The owner-authenticated Functions deployment is needed only to update invitation sender/subject and server-generated branding. Existing SMTP credentials are reused. Firebase/Google-hosted app labels and installed native icons are separate owner/device release steps; do not claim a web publication changed them. The final PR is the source of the reviewed commit, full validation and live publication evidence. The prior recurring upgrade is published in PR #25; owner confirmed its deployment and all indexes READY before Pages run `46280700386` published merge `52f5da9`.

## Active: categories and family recurring upgrade — November 29, 2026

The owner approved family-wide recurring management, pending receipt-required occurrences and an administrator-controlled mandatory-recurring flag (no automatic Subscriptions migration). PR #25 is being expanded on `codex/recurring-expenses`, including published main/PR #26 iPhone invitation polish. Earlier instructions to deploy `18cbebf` are superseded; use only the new exact reviewed hash supplied after regression checks and CI.

Implemented expense-only category management, built-in Income/Refund/Cashback choices below a divider, recurring income, a dedicated family Recurring Expenses page, confirmed End/Restart, future-only edits, a separate upcoming forecast and receipt-pending completion/recovery through existing hourly maintenance. Invite remains in Family settings. Historical category IDs, archived labels, old recurring IDs/request hashes and accounting calculations are preserved. No destructive data migration or reseeding is needed. See [the behavior, compatibility and validation notes](CATEGORIES_RECURRING_UPGRADE.md) and [deployment order](RECURRING_EXPENSES.md).

Focused recurring integration 30 and Chromium UI 6 checks pass; finance 14, backend unit 24, TypeScript, lint and web/Android/iOS JavaScript exports pass. The final PR #25 handoff is the source for broader regression results, exact-head GitHub CI and the reviewed deployment hash; do not claim production deployment or native-device proof. Owner-authenticated Cloud Shell is required for the reviewed receipt API, maintenance, rules and all five relevant indexes **before** frontend publication. No invitation SMTP/store redeployment, secrets or M2 tag change is needed. After publication, verify real due posting with devices closed and physical iPhone/Android flows.

Older entries below are historical checkpoints; this section supersedes their recurring eligibility/management/deploy behavior. Receipt-required categories now produce Pending items instead of being rejected/paused, and ended schedules can restart with the same ID.

## Recurring expenses prepared; Google signup published — November 28, 2026

PR #24 is merged at `b6235bba9eecaec6cca7bc37666545f0128c35c3`; full CI `46219604027` and Pages `46220132237` succeeded. The served entry bundle is `entry-7ae3f5380b43ecff57ef1e6281a2f8fb.js` (SHA256 `f362907721832d18b1c92f6e8c12fd000a81baf1cfeaa84df2c2b6dab0adb17b`), checked for shared Google signup, visible cancellation feedback and explicit fresh invitation resend. No Firebase deployment was needed. Physical iPhone Google OAuth and real registered-recipient email delivery still need owner retesting; no SMTP/template changes are requested.

The separate `codex/recurring-expenses` feature implements the owner's **automatic due-date posting** choice. Shared controls ask frequency and duration. Firebase's existing hourly maintenance adds due expenses transactionally with deterministic IDs, preserves month-end/leap-year anchors and saved time zones, and supports shared pause/resume/stop plus individual occurrence edits. Switching active family views does not cancel schedules while membership remains active. Removed/disabled owners and unavailable/receipt-required categories pause future posting. Account deletion scrubs private rule attribution and fences creation races; orphan cleanup covers all rule states. Existing allowance/status accounting is unchanged. The dashboard notices cloud-created entries and refreshes on resume without clearing an in-progress draft.

Calendar 4 and isolated recurring integration 19 checks passed initially; the final integration suite also adds invalid-input coverage and tests that viewing another family preserves repeats. Focused Chrome 3 + iPhone WebKit 3 UI checks pass. TypeScript/lint, finance 14 and backend unit 24 checks pass; web/Android/iOS JavaScript exports completed (not native device builds). Full final CI remains required on the reviewed recurring head. See `docs/RECURRING_EXPENSES.md` for limits, tests and deployment order.

**Do not merge/publish recurring frontend before the owner deploys its reviewed receipt API, hourly maintenance, Firestore rules and indexes in Cloud Shell.** Only those two existing functions need updating; no new SMTP secret, store function, purchase activation or release tag is involved. Supply a concrete reviewed hash after CI, wait for Deploy complete and ready indexes, then publish. A real due posting with every device closed remains a separate live acceptance check.

## Google invitation signup and recurring expenses — November 28, 2026

Owner's iPhone invitation opened login; Google did not finish and showed no message, while Create account had no Google option. Added a shared Google signup action, safe visible Google-interruption feedback, and an explicit fresh-invitation send. The backend does not exclude registered recipients; the existing UI could reuse an old deduplicated send request even after reopening its retained drawer screen. Preserve request idempotency and recipient cooldown. See `docs/GOOGLE_INVITATION_SIGNUP.md`; real iPhone OAuth/inbox testing remains required. Do not reset SMTP secrets or Firebase email-template settings solely for this client fix.

### iPhone follow-up — November 28, 2026

Owner confirms real invitation delivery to an existing account and successful Google account creation/join after deleting that older account. The remaining polish request is an immediate blocked-join notice, fully visible Google signup on short screens and no repeated sign-in after account creation. `codex/iphone-invitation-polish` uses the shared dialog/AuthCard, resets auth-page scrolling on focus, shows the current signed-in email and transfers Google's already authenticated same-project user into durable Auth with the public `updateCurrentUser` API, eliminating a second provider sign-in request. Last-admin guards, explicit family joining and destructive same-user reauthentication remain intact. See `docs/INVITATION_JOIN_POLISH.md`. Real iPhone retesting of this follow-up remains required; a frontend Pages publication is sufficient.

Owner also requests an entry-card recurring-expense control with frequency and duration, and explicitly chose **Add automatically on the due date**. Implement through Firebase so schedules work while the app is closed, preserve existing required-receipt and family-access rules, and prevent duplicate due entries. This is a separate feature, not a change to allowance/spending calculations. Prepare all code/tests before asking the owner for its necessary cloud deployment.


## Dashboard visual/UX polish — November 24, 2026

Owner supplied an explicit dashboard-only visual/UX brief. Shared UI changes are on `codex/dashboard-ux-polish`; follow `docs/DASHBOARD_UX_POLISH.md` for work order, financial-display boundaries and preview instructions. Keep data/services/routing and accounting calculations unchanged. The old ring used remaining earned allowance while its bar used full-month spending; the new bar preserves that spending percentage. Pace and daily guide are display-only derivations. Required receipts, uploads/retries, current defaults, edit/delete actions and access rules remain intact. No dependency or cloud deployment is needed for this UI-only update. Publish through the existing Pages workflow after validation.

Previous feature checkpoint: PR #21 merged at `651d9bb`; owner reported successful targeted receipt API deployment, Pages run `45481581677` succeeded, and live branded handler/recovery forms were checked at 360px. Owner then confirmed saving the Firebase Authentication custom action URL. Do not request that setting or SMTP deployment again. Fresh real-email appearance and real leave-family tests have not yet been reported. Store purchasing stays disabled and the existing Milestone 2 release tag must not move.


## Active: Leave family and branded verification — November 23, 2026

The owner confirms invitation email delivery, signup, verification and joining now work after `INVITATION_SMTP_PASSWORD` version 2 was attached to `familyInvitationsApi`. The older mail-failure sections below are historical; do not repeat sender/password setup.

Prepared `codex/leave-family-branded-verification`: Account and Switch family offer a confirmed departure that retains account/shared records and prevents the last live administrator from leaving. Users without a family can access personal Account actions. Shared AuthCard/controls now brand verification, password reset, email recovery, invitation verification and forgotten-password screens. All new email actions require explicit confirmation, keep trusted invitation context, reject arbitrary return destinations and offer bounded connection retries. `AGENTS.md` records the owner's shared-UI requirement.

See `docs/FAMILY_LEAVE_EMAIL_ACTIONS.md` for deployment and test boundaries. Owner must deploy only the reviewed existing receipts API first; then publish the frontend after full CI. Once the new handler is live, owner must set Firebase Authentication templates' custom action URL to `https://atashvibe.github.io/DailyBudgetApp/auth-action`. This console setting is separate from continuation URLs in source. Fresh emails must be tested afterwards. No new secret, Storage/rules deployment, subscription activation or release-tag move is needed. Real verification/leave and former-family attribution cleanup remain open until separately evidenced.


## Confirmed invitation sender authentication failure — November 23, 2026

The owner's mail audit at `2026-11-23T22:30:34.420Z` shows all sender/host/port checks true and the password secret attached. All three automatic attempts (22:03:25, 22:05:13, 22:06:49 UTC) are `failed` / `email-setup`, which the backend assigns to SMTP `EAUTH`. These messages were not accepted by Gmail; this is not evidence of inbox/spam delivery failure. The owner has been asked to create an App Password while signed in as dailybudgethub@gmail.com, enter its 16 characters into the masked Secret Manager CLI prompt, and accept the CLI's update of the function's secret binding. Confirmation/retest is pending; never ask for the password in chat. Firebase CLI 15.36.0 can update the bound secret version directly when Yes is selected, so do not require another whole-codebase deploy if it reports the function updated successfully.

Prepared a UI-only error fix: definite failed email reports Email was not sent with an accessible red alert; EAUTH explains the email service needs attention. Valid manual sharing is retained; accepted/unknown states and existing request deduplication are unchanged. An emulator-only authentication-failure fixture exercises the real backend outcome, proves one failed job/code persists across retry and no mailbox message was created. TypeScript/lint and focused Chromium2 + iPhone-configured WebKit2 checks pass (new failure + existing email/Google/join path). Full CI remains required before publication. No production backend/rules/data change is needed for this UI fix.

After the owner confirms secret rotation/function update, reload the app before creating one new test invitation: the old failed request intentionally remains deduplicated and cannot resend. Check a fresh outcome/inbox/code/link rather than treating old failed records as another credential failure. PR #19's six cloud-report tests/full CI passed and its diagnostics merged at `d90d04b`; prior UI/deployment recovery checkpoints remain published.

## Active: real invitation email missing — November 23, 2026

The owner has completed deployment and HTTP invocation repair. The UI is published; PR #18's complete CI passed, it merged at main `191e9c3`, and Pages run 45276962400 succeeded. The invitation POST correctly returns JSON 401 without authentication; this proves reachability, not email delivery. The owner tested three recipient emails and reports app success with none received. Exact UI confirmation/provider/spam details were requested but not supplied; do not assume Gmail accepted these attempts, or treat displayed invitation codes as delivery evidence.

Prepared a narrow read-only mode in the existing cloud report (`DAILYBUDGET_MAIL_AUDIT=1`, or file CLI flag `--invitation-mail`). It checks effective sender/host/port matches and password-secret binding as booleans, then reads only five most recent automatic-delivery states/failure codes/timestamps using Firestore field projection. It makes two authenticated GETs to fixed Google endpoints with the DailyBudget quota header; it never sends/resends email, changes configuration, reads secret values or returns recipient addresses, invitation codes, document IDs, tokens or raw errors. Six cloud-report tests pass, including redaction and blocked/empty distinction. Ask the owner to run the reviewed script from Cloud Shell and return its sanitized output. No further deploy is required for this check.

## Cloud deployment confirmed; HTTP invocation recovery — November 23, 2026

The owner reported enabled SMTP secret version 1, corrected SMTP user/host/port, retried the interrupted deployment and supplied **Deploy complete!** for reviewed source `f45d303`. PRs #15/#16/#17 are now merged into main (`50aa679`); its tree is identical to reviewed source. Pages publication succeeded (run 45274648030). Live HTML/JavaScript return HTTP 200 and include the new Settings, Account/receipt and subscription UI markers. Served bundle is `entry-5669fd74fdae68dda04accffb6a75910.js`, SHA-256 `30bb35671429c03cb4a8c52833d4b935171de2c64361af29d0ba7c93a262aa35`. Paid store purchasing remains disabled; real inbox delivery, store/device tests and the remaining recovery/privacy gates are still unverified. Do not ask the owner to repeat password setup or deploy all functions solely to fix HTTP access.

Live receipt `/access` rejects anonymous callers with the expected HTTP 401. The new invitation and store-notification endpoints return Google's HTTP 403 before their handlers. Firebase CLI 15.36.0 sets the default public invoker on creation but leaves unspecified invoker unchanged on updates; interrupted initial creation can therefore leave invocation permissions unrepaired by a successful retry. This is consistent with the symptoms, not proof of the exact live IAM policy. The owner has been given two targeted `gcloud functions add-invoker-policy-binding ... --member=allUsers` commands, which handle gen2 Cloud Run invocation. The owner supplied successful `roles/run.invoker` bindings for both services. Live recheck now returns the expected application JSON HTTP 401 from an empty invitation POST, while store-notification GET `/` reaches Express and returns its expected unsupported-route 404. No invitation was sent by these probes. Real inbox/code/link/join testing was requested from the owner and remains pending. These permissions expose only the HTTP entry points; Firebase-token/current-family checks, store signature verification and private Storage/Firestore rules remain in place.

The source now declares `invoker: "public"` explicitly on all three existing HTTP functions, so future update deployments can restore their intended invocation policy. Scheduled maintenance is unchanged. No new password, schema, payment activation or data access was introduced. A local generated-endpoint check verifies the three public invocation declarations and absence of an HTTP trigger on maintenance; full CI must pass before merging this recovery change.

## Shared visual refresh — November 23, 2026

The owner's visual brief is implemented on `codex/shared-ui-polish`, stacked above the subscription checkpoint PR #16. See `docs/UI_POLISH.md` for the seven delivery stages, changed files, preview instructions and deliberate exceptions. The existing framework, service calls, financial calculations, database/rules and dependencies are unchanged relative to `2cc60e0`; the requested Account destination reuses the original Settings profile/deletion handlers. Inter uses existing expo-font, with its OFL license bundled. Shared controls, nested budget areas/category sheets, Account, drawer and receipt states use the tokens. Free-family receipt guards and account identity/sole-admin protections remain.

Normal-size white button text uses #0C8573 for AA contrast; #0F9D88 stays the accent. Inputs are now 48px per the latest brief, superseding the earlier 60px preference. Information glyphs remain uniformly 20px with a 48px touch area. Existing Auth photos/initials are used; custom profile-photo storage/avatar persistence is deferred under the explicit no-model/no-storage-change constraint. Unloaded category groups say View categories rather than adding aggregate reads; category defaults and the drawer library's animation remain.

TypeScript/lint, finance14/cloud4/backend-unit20 and web/Android/iOS JavaScript exports pass. All 23 Chromium flows pass (receipts9, invitation/visual9, deletion5); after final copy changes, the phone/Edit and three new visual cases pass again. Nine iPhone-configured WebKit checks pass (phone/Edit1, visual3, protected account deletion5). An obsolete Family Setup assertion was corrected to Family setup; the WebKit test clicks the opening sheet field before entering/verifying text. No native binary or physical phone test is claimed. UI review: PR #17, stacked on #16; final-head GitHub checks must be green before merging.

Keep PR #15 open until owner SMTP secret storage and reviewed Firebase Functions/rules deployment are verified; only the masked secret prompt has been received. PR #16's full GitHub checks passed (run 45237767202), but real store products, native builds, sandbox purchases/notifications and activation are still pending. Payments default disabled. Do not publish this stacked UI independently against old production rules, claim live invitation delivery or move the Milestone 2 tag.

## Subscription foundation and incoming visual brief — November 23, 2026

The owner supplied the complete subscription specification and selected **direct Google Play / Apple integration**, declining RevenueCat. Proposed USD prices are 4.99/8.99/14.99 monthly, annual 15% discount rounded to 50.90/91.70/152.90; shared family quotas are decimal 2/5/20 GB with a hard 10 MB file cap. Premium alone offers a one-month store-configured trial. No live purchase, price, trial or paid access was activated. The old unanswered pricing question is superseded by this specification.

New private catalog, store verification/bindings, Google OIDC/Apple signed notifications, reconciliation/manual refresh, native expo-iap adapter, storage meter, subscription screen, downgrade ZIP review and owner How-to are prepared. RevenueCat/react-native-iap/Nitro experiment dependencies were removed; installed native billing dependency is **expo-iap**, using existing Expo framework. Downgrades keep selected newest/oldest originals that fit, export extras in 50 MB ZIP parts, require separate deletion confirmation, and block uploads until a verified upgrade. No unchosen automatic excess deletion is enabled. Paid cancellation preserves access until verified period end, then 30-day downloads; manual-grant behavior remains separate. Store ownership transfers require operator review.

Local checks: TypeScript/lint, backend units20, existing rules14, initial full integration65, plus focused subscription suite15 including new refresh cooldown and quota-change race. Store-response tests are mocked in isolated Firebase emulators; actual Apple certificate verification rejects forged JWS. Real store/native-build/device/webhook evidence remains absent, so purchases default disabled. `docs/SUBSCRIPTIONS_ADMIN.md` contains configuration/testing instructions. Source is not deployed. PR #15 (67c2aed) for Premium discovery/invitation emails remains open, GitHub checks passed, owner was at the masked SMTP secret prompt; successful secret storage/deployment has NOT been received. Preserve that dependency; do not claim real invitation delivery.

A new pasted **VISUAL/UX ONLY** brief is now active alongside subscriptions: tokens in existing styles file, nested Settings cards/category sheets, a separate Account screen reusing deletion safeguards, drawer icons/family header, plain-language receipt empty state and shared polish at 360px. No new UI dependencies, models, backend logic or schema are authorized for that visual pass. Profile-photo upload/selection would violate its explicit model/storage constraints; use initials/existing auth photo and report custom avatar persistence deferred. White on requested #0F9D88 is only 3.39:1; use #0C8573 (4.55:1) for normal-size white button text and keep #0F9D88 accent. No theme file exists beyond app/components/common/dashboardStyles.ts; put shared tokens there. User asks delivery steps in order and file summaries after each step. Keep UI changes in separate reviewable commits from billing. Do not spawn agents.

## Premium discovery and emailed invitations — November 22, 2026

Prepared the requested Upgrade family to Premium entry points in family/per-entry receipt viewers and a plan page that honestly disables checkout. No pricing/paid access/payment was created. Explained existing cancellation semantics: uploads/replacements stop when access ends; current members have 30 days to read/download/export, then scheduled cleanup may remove eligible receipts while budget entries remain. Separate global receipt-administrator sponsorship remains independent of subscriptions.

Added the authenticated `familyInvitationsApi` in the existing us-west1 region, SMTP via Nodemailer, a Secret Manager-only password binding, server-derived family authority, verified sender/recipient checks, fixed HTTPS code/link emails, ten-minute expiry, bounded quotas and seven-day private request deduplication. SMTP acceptance is not inbox proof; uncertain outcomes are not automatically resent. Existing hourly maintenance removes expired private mail records. An explicit manual share fallback reports that no email was sent. Login/Google/signup/password recovery preserve the link, and joining requires an explicit action.

Security review exposed concrete adjacent defects: unverified/expired/consumed invite use, former creators bootstrapping their old membership/deleting a family, and signup rollback deleting an existing `auth.currentUser`. Closed those gaps, made both new-family paths atomic and preserved accounts after uncertain/failed setup. This does not complete former-family personal-attribution cleanup.

Local verification passes: TypeScript/lint; 14 finance, four cloud-report, nine backend unit, 14 Firestore rules and 52 backend integration cases; all 20 Chromium browser flows (9 receipt/sign-in + 6 invitation/Premium + 5 account deletion). The six new invitation/Premium browser cases also pass in iPhone-configured WebKit, and production web plus Android JavaScript exports pass. These are not physical-device or native-binary tests. No production email was sent. Owner Google credentials remain unavailable here: secure SMTP setup and Functions/rules deployment must precede frontend publication because old two-step family creation does not match the new atomic bootstrap rules. Detailed setup and limitations: `docs/PREMIUM_INVITATIONS.md`. Pricing/billing period and first-release purchase scope questions remain unanswered. Milestone 2 tag is unchanged; Apple remains deferred.

## Published checkpoint and next Android milestone — November 22, 2026

PR #14 merged as `b04c2f5`. Full GitHub verification succeeded: four cloud-report tests, 14 accounting tests, six receipt unit tests, 11 rules tests, 40 receipt integration tests, nine receipt/sign-in browser flows and five account-deletion browser flows. Run: https://github.com/atashVibe/DailyBudgetApp/actions/runs/45062234202 . The updated Google startup flow also passes a focused local emulator run (18.7 seconds). Earlier failed attempts and the bounded startup/trace mitigation are documented below; no product authentication/UI behavior was changed.

The owner has a personal Play Console account; creation date and verification/production access are still unknown. A preference question about including family Premium purchases in the first public release is pending; do not infer an answer. The next recommended delivery milestone is a fresh Android build installed through Google Play Internal Testing, followed by the applicable testing/store gates in the roadmap. No new native build or Play upload/submission was performed in this session. Android-first scope keeps Apple/iOS and advanced reports deferred. Cloud configuration is verified as recorded below; actual backup copy/restore, receipt-original recovery, budget period/scope/recipients/delivery, effective IAM and retained-copy expiry remain open.

## Android-first release planning and CI follow-up — November 22, 2026

The owner asked what remains before the first Play Store release and confirmed an existing personal Play Console account. Creation date, identity-verification status, app record and production-access/testing gate are still unknown. Added a dated Android-first checklist to the roadmap with current official Google sources: latest signed store build/Play Signing and Google login, real Play-installed device/family/deletion checks, operational recovery gates, store forms/listing/reviewer access, conditional 12-testers/14-continuous-days closed testing for accounts created after November 13, 2023, and production review/rollout. Current target-API guidance is Android 16/API 36. Paid family Premium's inclusion in release one is undecided; if included, its policy-compliant purchase/backend verification and lifecycle must be built/tested. Do not infer that a prior preview APK or web publication fulfills this. Apple/iOS and advanced reports remain deferred. Next delivery milestone is a fresh Play Internal Testing build, not immediate public submission.

PR #14's report changes pass four unit tests and have been verified by the owner in Cloud Shell. Two GitHub attempts timed out in the existing first Google-popup browser flow; eight other receipt flows passed. The unchanged Google flow passes a focused local emulator run with tracing. Improve the first cold-page test to wait for DOMContentLoaded plus its existing explicit app-readiness check, wait for popup DOMContentLoaded, bound browser action/navigation waits to 30 seconds and retain/upload emulator-only failure diagnostics for three days. No functional assertions are removed and the overall test timeout is not increased. Full GitHub validation must pass before merging; the original timeout's exact action was not captured, so do not claim a proven product root cause. No app UI/authentication behavior changed in this CI adjustment.

## Cloud inspection verified: existing budget and email privacy — November 22, 2026

The owner ran the corrected report (`8cd6f12`) at `2026-11-22T19:26:14.193Z`. Auth privacy became readable and `emailEnumerationProtection` is true. Budget inspection still reported `SERVICE_DISABLED` with `consumerProjectMatchesDailyBudget: true`. The owner enabled only `billingbudgets.googleapis.com` for DailyBudget and supplied the successful operation result. No Authentication setting, IAM role, budget amount or recipient was changed.

The owner's next report at `2026-11-22T19:28:18.981Z` reads both configurations successfully. An existing applicable budget named `Firebase Project dailybudget-35c26` is USD 10, with CURRENT_SPEND thresholds at 50%, 90%, 100% (USD 5/9/10). Default billing IAM recipients are enabled and no custom Monitoring channels are configured. Preserve this budget; do not create a duplicate or assume the support email is an actual recipient. Its period/exact project scope and delivered notification evidence were not included in the report. Budget warnings do not cap charges.

Daily 14-day backups remain scheduled; no completed copy is listed yet, roughly 17 minutes after schedule creation. Keep actual backup/isolated restore, receipt-original recovery, inherited/object-ACL IAM review, real retained-copy expiry and device unknown-account/reset behavior open. Next: owner verifies actual billing recipients/delivery and the first backup when available, then plans restore and independent receipt-original recovery. Apple remains deferred; family Premium purchase/provider/pricing are still planned. See `docs/CLOUD_READINESS.md` and the roadmap for the verified/open split.

## Explicit project for cloud inspection — November 22, 2026

The owner's report from `df9b3c2`, timestamped `2026-11-22T19:21:00.402Z`, independently confirms the daily backup schedule with `1209600s` retention. No backup copy is listed yet (about ten minutes after schedule creation). The latest receipt maintenance invocation reports status 0 at `19:07:02.385108Z`; actual retained-copy expiry remains untested. Billing-budget and Auth-privacy checks return `SERVICE_DISABLED` for `billingbudgets.googleapis.com` and `identitytoolkit.googleapis.com`; the earlier script did not capture which consumer project Google used.

Found and corrected a missing inspection-request setting: raw gcloud user-token GETs did not send `x-goog-user-project`. Google's official print-access-token reference documents that these requests can otherwise produce disabled-service errors for the Cloud SDK project. This may explain the owner's errors but is not confirmed without a live rerun. The report now explicitly selects `dailybudget-35c26` on every read and emits only a boolean consumer-project match for recognized error metadata. It never prints another project identifier, credentials or raw error metadata. Tests verify the fixed header on every request and matching/mismatching/invalid consumer diagnostics. No API enablement, IAM grant, Authentication upgrade, backup change or payment action was performed.

Next owner action: rerun the corrected read-only report after publication. Do not infer that the APIs are disabled in DailyBudget from the previous errors alone. Keep billing alerts, email-privacy configuration, actual backup-copy/restore, original-file recovery and effective-IAM gates open. The workspace still has no Google owner credentials. Apple remains deferred; family Premium purchasing is still planned.

## Daily backup schedule created — November 22, 2026

The owner's Cloud Shell output confirms creation of the default database's daily backup schedule at `2026-11-22T19:11:07.568019Z`, ID `2030ce62-395e-45bc-8e87-9e3b672ca515`, retention `1209600s` (14 days), with `dailyRecurrence: {}`. A repeated create returned `ALREADY_EXISTS` for the same frequency. The first creation succeeded; leave this schedule in place and do not delete/recreate it to address the second response.

Schedule creation is now verified in the roadmap and `docs/CLOUD_READINESS.md`. A completed backup copy, isolated restore and independently protected receipt-original backup remain unverified. The next owner action is rerunning the read-only report from `df9b3c2` (or later) to list actual backup copies and obtain safe reason codes for the billing-alert/Auth-privacy 403s. The updated report was merged as PR #13; all GitHub checks passed. The workspace still has no Google owner credentials; no production mutation was performed from here. Keep Apple deferred and family Premium checkout/pricing pending.

## Live cloud findings and selected backup policy — November 22, 2026

The owner ran the published read-only report from `f706d86` in Cloud Shell and supplied the output timestamped `2026-11-22T19:02:41.864Z`. Firestore `(default)` is in `us-west2`, PITR is disabled, and both backup schedules and backup-copy lists are empty. Receipt storage has public-access prevention enforced, seven-day soft deletion, no public principals in the returned bucket policy, fine-grained access and no versioning/retention lock. This does not complete inherited/object-ACL review. The API is active using the default Compute service account; hourly maintenance is enabled and reports status 0 for its last invocation, which does not prove actual retained-copy expiry. Budget-alert and Auth-privacy checks returned 403; their configuration remains unknown.

The owner selected daily database backups kept for 14 days after disclosure of size-based Google backup-storage charges. `docs/CLOUD_READINESS.md` contains the reviewed setup/list commands and the separate cloud-original/restore gates. This workspace still has no owner Google credentials; the next owner action is running the schedule-creation command in Cloud Shell and returning its output. Do not mark the schedule, a READY copy or a restore complete yet. Database snapshots exclude receipt originals and Authentication identities, and same-project snapshots alone do not complete independent app recovery.

Improve the GET-only report with allowlisted Google denial reason/service diagnostics, never raw error messages or arbitrary metadata. A 403 may come from permissions, disabled APIs, token scope or quota-project requirements; do not grant broad IAM roles or enable APIs without evidence. No cloud settings, backup jobs, billing alerts, IAM roles, authentication policies or receipt data were changed in this workspace. No app UI/backend/rules change or owner redeployment is needed for this report update.

Prior roadmap implementation was merged as PR #12, deployed to Pages at `f706d86`, and verified with a live login/popup-opening smoke check. Milestone 2 remains `v0.2` at `d56ff46`. Family Premium purchasing is still planned, with pricing/provider/checkout pending; Apple remains deferred. Next: verify the selected backup schedule/copy, diagnose the two denied checks, then plan an isolated restore and independently protected cloud receipt backup alongside the two-phone family rehearsal.

## Roadmap execution and family Premium purchase request — November 21, 2026

The owner authorized the next roadmap work after Milestone 2 (`v0.2`, exact source tag `d56ff46`) and explicitly requested a future family-admin Premium purchase flow. The roadmap now specifies one verified purchase for one family, upload access for all current members, backend-only payment verification, admin-only checkout, cancellation/restore/refund handling, payer-role changes and sandbox/store-rule checks. Pricing/provider decisions and checkout implementation remain pending; no payment UI, charge or paid entitlement was created.

Google deletion confirmation now prepares a temporary in-memory Auth user before the tap, uses public Firebase reauthentication for the same UID, and refreshes the durable app user's credential without signing another user into the main session. The dialog preflights server ownership, supports retry, and blocks duplicate taps. Destructive cleanup rechecks current server membership/ownership after authentication, binds receipt cleanup to the expected UID and guards later cleanup stages against account changes. A cancelled/wrong-account confirmation performs no cleanup. Shared family history/originals remain for other members; sole-family cleanup remains explicit. Former-family personal-attribution cleanup still needs trusted backend work; Apple remains deferred.

Five account browser flows pass in Chromium and in iPhone-configured WebKit; all nine prior receipt/sign-in/layout/network flows also pass through the guarded demo-only runner. TypeScript, lint, production web export and the Android JavaScript export pass; this is not a native binary or a physical-device test. The new CI steps run both suites in the correct fresh-fixture order. They use only local Auth/Firestore/Storage emulators and disposable identities. Shared-data tests verify a second signed-in identity downloads the original bytes after the first identity is deleted, and a recreated Google account gets a different UID with no old membership. No production account deletion was attempted.

Live administration is currently blocked: `firebase login:list` reports no authorized accounts, gcloud is unavailable in this workspace, and the shared browser reports `Browser runtime unavailable`. A dependency-free, GET-only `functions/scripts/cloud-readiness-audit.mjs` is ready for the owner's Cloud Shell. Two unit tests verify host/method restrictions, project-budget filtering, secret filtering and blocked-permission handling. The report reads backup/storage/billing/job/Auth configuration; it does not perform a restore, deliver alert notifications, inspect inherited effective IAM or prove actual cleanup expiry. Do not mark those live checks complete without owner evidence. An asynchronous question asks whether the owner can open Cloud Shell; lack of a response is not authorization or evidence.

Next: finish the required GitHub checks and publish the frontend while keeping the Milestone 2 tag unchanged. No receipt Functions/rules deployment is needed for this confirmation fix. Continue the spare-account two-phone rehearsal and owner cloud report when available, then scope the remaining deletion/production tasks from the actual results.

## Milestone 2 release preparation — November 21, 2026

The owner approved releasing the current web/source checkpoint as Milestone 2 after shrinking the receipt information button to match Budget Overview. Both now use `components/InfoButton.tsx`: a fixed 20px outline glyph in the approved muted color, with a larger invisible tap area and accessible expanded state. The component deliberately has no size/color override props; the shared standard is documented at the top of the roadmap for future screens. Targeted Chromium and iPhone-configured WebKit checks pass: both controls have the same 20px bounds/glyph/color, explanations toggle with accessible expanded state, and inline layout/Edit behavior is preserved. TypeScript, lint and production web export pass.

Follow the existing Milestone 1 `v0.1` GitHub release convention with `v0.2`, titled "Milestone 2 - Family Receipts and Mobile Stability". Publish only after checks and Pages succeed, and tag the exact deployed main commit. This is a website/source checkpoint; no new native binary, payment integration or Apple sign-in is introduced. No Firebase/Cloud Shell deployment is needed. Record the actual published tag/URL in the PR/release notes after creation.

Roadmap review found a concrete follow-up: `services/accountDeletion.ts` calls web `reauthenticateWithPopup` without a resolver, but the main Auth initialization has no default resolver. Google sign-in was updated separately; deletion confirmation was not. Recommend fixing/testing same-user Google deletion confirmation and wrong-user rejection first, then remaining recovery/deletion checks, a two-person iPhone/Android family rehearsal and verified alerts/backup-restore/storage cleanup before a wider beta. This is a code-review finding, not a production deletion attempt; no account was deleted or modified during this review. Existing emulator evidence does not complete the live-device checks. Apple remains deferred; reports and payment integration remain later. Do not begin the next task until the owner chooses it.

## iPhone sign-in, Edit and compact layout — November 21, 2026

The owner tested the live website on iPhone 17 and supplied screenshots of a Google popup-blocked warning, a dashboard connection error, an oversized date control, Edit failing to reveal the form, and avoidable receipt/progress lines. Prepared on `codex/iphone-entry-and-session-fixes` from published PR #9/main `54ed8b6`.

The entry date has explicit browser appearance, width and height bounds with no vertical native padding; pickers have matching text/width. The requested 60px fields and existing teal stay. Receipt label and free-family information/Premium paperclip now share one row. Month/year progress labels share a header with their figures, with bars beneath; shortened currency formatting retains cents when present and full accessible amounts. Edit waits for the form to expand, then scrolls the actual browser ancestors into view; native AppScreen now forwards its ScrollView ref. Later form edits do not trigger repeated scroll jumps.

Google's browser popup setup is prepared before enabling the button, in a separate in-memory Firebase Auth instance so its Safari/mobile iframe cannot block restoring the main durable session. Successful Google credentials sign into the existing app Auth instance; the temporary OAuth session is signed out. No new identity provider/backend/service was added. Login observes completed authentication, prevents duplicate requests and uses one bounded profile-routing path, avoiding profile-load failures reported as failed Google sign-in. Missing signed-in profiles go to family setup. Apple stays disabled.

Transient cloud reads retry with 2/4/8-second backoff within a 30-second budget. Only reads are replayed, permission errors are not retried, network restarts are coalesced, authentication/drafts/writes are retained, and cached missing profiles/families do not cause setup redirects. Dashboard spending reads have explicit errors/retry and do not display invented zero totals when the first read fails. The owner's screenshots establish the symptoms, not a proven iPhone OS defect; no production account/device logs or credentials were accessed. Physical iPhone 17 and Google account selection remain owner checks. No Firebase configuration or Cloud Shell deployment is required; publish the website after validation.

## Google popup regression — November 17, 2026

PR #8/main `7b5a127` is published. The owner immediately reported Google sign-in failure. Reproduced on the live website before changes: `auth/argument-error` from Firebase's missing popup resolver. The explicit `initializeAuth` session-persistence change retained local storage but removed `getAuth`'s default OAuth resolver. Supply `browserPopupRedirectResolver` directly to web `signInWithPopup` calls, so Google can open on demand without proactively starting an OAuth iframe during saved-session restoration. Apple remains disabled. Add actionable Google errors and treat user cancellation quietly. A new emulator-backed browser flow covers popup opening, cancellation/retry, successful fake Google sign-in to an existing family and session restoration from `/login`. Keep existing saved-session/network-recovery behavior. No Firebase configuration, backend/rules deployment or user data changes are required. All seven emulator-backed browser flows pass, including the new Google flow and existing receipt/layout/session-recovery checks; TypeScript, lint and production web export pass. Publish the hotfix and verify the live Google popup without entering production credentials. Actual S22 account selection remains the owner's device check.

## Reference dashboard and session fixes — November 17, 2026

PR #7/main `e8d884a` is live with compact paperclip, receipt gating/layout and Back confirmation. The owner requested the supplied dashboard layout, fields 20% taller, existing teal, an admin category icon library, and S22 repeat-login/spinner troubleshooting. Prepared on `codex/dashboard-reference-layout`; read `docs/DASHBOARD_LAYOUT_SESSION_FIXES.md`. Six browser flows and accounting checks pass, including saved-login restoration and a deliberately stalled profile request with Retry/recovery. No backend deployment is needed. Browser storage changed from IndexedDB preference to durable local storage, so one fresh sign-in may be needed. Actual S22 browser/APK context was asked asynchronously and remains unanswered; hardware/native APK verification is not claimed. Publish website after checks; APK delivery needs a native rebuild if that is what the owner uses.

## Backend deployed and compact paperclip prepared — November 16, 2026

The owner deployed `55c40ae` successfully through Cloud Shell (rules and both receipt Functions). They then requested a small icon-only paperclip opening the native/device chooser instead of expanding three similar form buttons. Implemented direct web image/PDF selection and a native camera/files choice; five browser flows, types, lint and production export pass. Backend/rules are unchanged from the deployed commit, so do not request another Cloud Shell deployment. Next: finish PR #7 checks, merge/publish its website and verify the served bundle. User account grants and cost approval persist. Exact phone chooser appearance/camera availability remains a device check.

## Receipt settings and navigation fixes — November 16, 2026

PR #6/main `fba9a89` is deployed and the owner tested it. New reported bugs: free-family admins can enable required receipts, long filenames push Remove outside the form, and Dashboard Back looks like sign-out. Prepared fixes on `codex/receipt-settings-navigation-fixes`: entitlement-checked category API/rules, disabled enable switches without upload access (clearing stays available), bounded filename/Remove layout and explicit Back sign-out confirmation preserving cancelled drafts. Cold authentication startup and login history are corrected. Read `docs/RECEIPT_NAVIGATION_FIXES.md` for tests and Cloud Shell commands. This follow-up requires backend/rules deployment before frontend publication; no new billing setup, owner-role assignment or cost approval is needed.

## Premium attachment visibility and Cloud Shell session — November 16, 2026

The owner added: Premium families see Attach receipt; free families see an information icon explaining that receipt attachments require upgrading the family to Premium. Implemented using server `canUpload`, preserving administrator-sponsored and ordinary Premium-family member access. Three browser flows, types, lint and production export pass. The owner’s fresh Cloud Shell started in `~` without Node 24; `nvm install 24` succeeded, but `git fetch` failed because they were outside the repository. Instructed `cd ~/DailyBudgetApp-receipts` before fetching. PR #6 remains pending backend deployment, then frontend publication. Existing cost approval and administrator grant persist.

## Required category receipts follow-up — November 16, 2026

The owner confirmed the receipt feature from merged PR #5/main `7885ff8` works, then requested family-admin category requirements and attachments on the entry form with gray Save until a required receipt is selected. Prepared on `codex/required-category-receipts`: per-category boolean, form attachment selection/removal/progress, backend-only drafts with atomic final financial entry creation, server/Firestore enforcement and all-category-type attachments. Existing receipts satisfy edits; abandoned 24-hour drafts use the existing cleanup worker. Read `docs/CATEGORY_RECEIPTS.md` for tests and deployment commands. This follow-up is not yet deployed or published. The owner's existing role, active Blaze setup, current bucket and cost approval persist. Deploy backend/rules/indexes through the owner's authenticated Cloud Shell before merging/publishing the follow-up frontend. Do not repeat the original owner-role setup or request cost approval again.

## Receipt website connection — November 16, 2026

The owner confirmed seven-day build-image cleanup succeeded and the trusted administrator script granted receipt-administrator access to their verified existing account, without assigning Premium. The backend and rules/indexes are deployed in the existing Firebase project. The Pages workflow now defaults to the public receipt API URL (`https://us-west1-dailybudget-35c26.cloudfunctions.net/receiptsApi`), with an optional repository variable override; no manual Actions-variable permission is needed. Next: publish PR #5, verify Pages and have the owner test a signed-in upload/download/export. Authenticated production family operations, actual scheduled cleanup and native rebuilt-device checks remain unverified.

## Deployed backend checkpoint — November 16, 2026

The owner's Cloud Shell deployment output confirms receipt API and hourly maintenance Functions were created successfully in us-west1 with Node 24; Storage/Firestore rules were released and indexes deployed. API URL: `https://us-west1-dailybudget-35c26.cloudfunctions.net/receiptsApi`. A direct unauthenticated GET `/access` from this workspace returned HTTP 401 with the expected sign-in error, confirming the deployed gateway responds and rejects anonymous access. Authenticated family operations and scheduled production cleanup remain unverified.

The CLI ended with an unexpected error at the post-deployment Artifact Registry cleanup-days prompt, after the successful service creation messages. Do not repeat deployment solely for that prompt. Next: set the functions build-image cleanup policy separately for us-west1 (seven days), verify it, assign the owner's verified existing UID through trusted Cloud Shell, configure the GitHub API URL, publish the reviewed frontend and test actual family receipts. Build-image cleanup does not delete receipt originals.

## Latest Cloud Shell checkpoint — November 16, 2026

Owner reports Blaze enabled; Storage exists and its visible file list is empty, US-WEST1/REGIONAL with seven-day soft deletion. Public access prevention update completed successfully. Firestore is us-west2. Owner’s own Cloud Shell can list Firebase projects. Receipt service defaults to us-west1. Backend runtime/CI updated to Node 24 to satisfy locked Firebase Admin transitive dependencies requiring >=24.12.0. Deployment and trusted owner-UID assignment still remain; no production receipt service deployment has been confirmed.

## 2026-11-16 — Cloud activation approved; Google sign-in required

The owner approved proceeding with the documented Firebase cloud setup and usage-based charges. PR #5 checks passed on GitHub. Read-only access checks found no Firebase CLI session or Google Application Default Credentials in the workspace. GitHub repository Actions secrets/variables operations return HTTP 403; the browser reports `Browser runtime unavailable` and the desktop viewer cannot attach. No production settings were changed. Asked the owner to open their existing Firebase project and identify Spark/Blaze as the first guided setup step. Approval persists; do not request it again.

## 2026-11-16 — Family receipts prepared for review

Prepared shared family receipts, Firebase gateway/retention, original-file ZIP export and separate global administrator setup on `codex/firebase-receipts`, preserving main `55a9f6f`. Every current member can replace/delete. Verified 30 receipt integration, 11 rules, 6 policy and 14 finance tests, browser workflow, types, lint and web export. No production backend/rules/billing deployment. Cost approval was subsequently received (see the latest entry); live/device verification remains pending. See `RECEIPTS_REPORT.md` and `RECEIPTS_SETUP.md`.

This file records verified milestones, release decisions, and current blockers. `ROADMAP.md` remains the authoritative checklist.

## Documentation Rules

- Mark work complete only after it has been verified.
- Record the date, outcome, and supporting commit or build identifier when available.
- Never place passwords, verification codes, private keys, or private-key contents in this repository.
- Keep the roadmap, this log, and the next-session prompt synchronized at stable checkpoints.

## Project Identity

- Product name: **DailyBudget**
- Domain: `dailybudgethub.com`
- Public beta/support/feedback email: `dailybudgethub@gmail.com`
- Apple bundle identifier: `com.atashvibe.dailybudget`
- Android package: `com.atashvibe.dailybudget`
- Firebase project domain: `dailybudget-35c26.firebaseapp.com`
- Expo owner/project: `@atashvibe/DailyBudgetApp`

## Verified Milestones

### 2026-08-04 — Apple and Firebase authentication foundation

- Sign in with Apple was configured for the web and prepared for native iOS.
- The Apple App ID, Services ID, Firebase callback, and Apple authentication key were configured.
- Apple web login was tested successfully.
- Evidence: commit `7933588` (`Complete secure Apple sign-in`).

### 2026-08-04 — Initial beta roadmap and account deletion

- The release roadmap was added.
- Account-deletion behavior and related release requirements were implemented and documented.
- Evidence: commit `aa30f63` (`Add release roadmap and account deletion`).

### 2026-08-04 — Security and mobile-beta checkpoint

- Firestore rules and indexes were added, tested, and deployed.
- Secure invitations, admin-role handling, personal-data cleanup, and mobile configuration were completed.
- Dashboard layout, Apple relay-email display, amount formatting, administrator-name display, and loading performance were improved.
- TypeScript, lint, Expo dependency validation, Firestore security tests, and production web export passed.
- Firebase iOS configuration was added for `com.atashvibe.dailybudget`.
- Evidence: commit `164c28a` (`Secure family data and prepare mobile beta`).

### 2026-08-04 — Android real-device preview

- EAS Android preview build `ec5e23ee-272b-4be0-8dc1-31ca3a1c1a9a` completed successfully from commit `164c28a`.
- The APK was downloaded, installed, opened, and confirmed running on a real Android phone.
- Apple login is intentionally unavailable in the native Android app.

### 2026-08-04 — Account portability and reporting roadmap

- Forgot-password recovery was added as a beta-release requirement.
- Apple-created accounts gaining Android access through a linked provider was added as a beta-release requirement.
- Reports and graphs were documented as a Version 2 candidate so they do not delay the safe beta.
- Evidence: commit `9848119` (`Document account recovery and reporting roadmap`).

### 2026-08-04 — Public beta contact

- Selected `dailybudgethub@gmail.com` for beta feedback and initial public support.
- The roadmap, project log, and next-session prompt were synchronized.

### 2026-11-13 — Password-reset request flow

- Added a Forgot Password action and an accessible, scrollable reset-request screen.
- Firebase sends the reset email; unknown/disabled accounts receive the same app
  confirmation as successful requests. Network, rate-limit, and validation errors
  allow retry, and a synchronous guard prevents concurrent submissions.
- Added provider-recovery guidance and a manual verification checklist in
  `docs/ACCOUNT_RECOVERY_TESTING.md`.
- Verification: `npx tsc --noEmit`, `npm run lint` (with Expo telemetry disabled
  for this workspace), and `git diff --check` passed.
- Production web export was attempted but failed with `auth/invalid-api-key`:
  this fresh workspace has no `EXPO_PUBLIC_FIREBASE_*` configuration. No live
  authentication requests, email delivery, or device tests were performed.
- Owner direction: defer Apple-specific work for now; preserve existing Apple
  sign-in and leave unfinished Apple requirements unchecked.

### 2026-11-13 — Firebase-backed cloud workspace

- Corrected the missing-environment blocker: `firebaseConfig.ts` defaults to
  public client settings from the existing tracked Android configuration.
  Environment overrides remain supported. No Android app ID is used for web.
- Verified the client key against Firebase Auth's public project configuration;
  the project authorizes `localhost` for web sign-in.
- TypeScript, lint, production web export, and whitespace checks passed.
- Started Expo web on port 8083 and verified the login screen in shared cloud
  Chrome. Synthetic invalid credentials received the expected "Incorrect email
  or password" response. Verified recovery navigation, empty-email validation,
  and navigation back to sign-in.
- Authenticated budget workflows and reset-email delivery remain unverified.
  No rules, users, or financial data were changed.
- Owner selected cloud workspace only; no public web deployment was performed.
- GitHub read access works. Push dry-run failed because this workspace lacks
  GitHub credentials. The suggested GitHub connection is not yet confirmed.

### 2026-11-14 — GitHub connection and saved cloud checkpoint

- GitHub connection confirmed working with repository push permission.
- Pushed checkpoint `9f910e2` to `codex/cloud-workspace-password-recovery`.
- The earlier GitHub authentication blocker is resolved. Main remains unchanged.

## Current Blockers and Next Priorities

### 2026-11-14 — Agreed budget calculation corrections

- Owner confirmed monthly allowance resets, while yearly spending retains all
  months, and authorized implementing the reviewed rules.
- Excluded income/cashback from monthly/yearly budget spending. Refunds still
  reverse spending in their own entry period. Monthly status remains based on
  the full month; yearly status now uses the full 365/366-day calendar year.
- Bounded monthly/yearly bars to 0–100% and used whole-cent arithmetic to avoid
  false negative-zero balances and recovery days. Added clear summary guidance.
- `npm run test:finance` passed all 14 tests; TypeScript and lint passed. Tests
  include unchanged summaries after income/cashback, excess refunds, independent
  monthly/yearly status, fresh monthly allowance, annual compensation, leap years,
  status thresholds, period boundaries, cents, and zero budgets.
- Added the finance checks to the Pages workflow before build/deployment.
- Production Pages-path export passed. PR #3 merged as `584450f` and Pages run
  `43585618133` successfully ran finance tests, built, and deployed the update.
- Verified the live login HTTP 200 response and updated JavaScript summary text.
  Rendered the actual summary component with synthetic data through React Native
  Web: both negative-total spending bars had width 0%, and monthly over-budget
  could coexist with annual on-track status. Authenticated phone verification is
  still pending. No stored records changed; other audit findings remain open.

### 2026-11-14 — Accounting review requested by owner

- Owner specified that income must not change allowance/status, cashback must not
  change allowance, and negative net expenses must display an empty spending bar.
- Inspected reporting, summary formulas, dashboard loading, entry creation/editing,
  categories/areas, amount/date input, daily-budget settings, rules, and CSV export.
- Ran the actual reporting and summary functions with synthetic records. Reproduced
  income/cashback offsets, negative progress widths, on-track status with negative
  allowance, future-entry inclusion, timestamp omission, floating-point false
  recovery, a daylight-saving day-count error, and the date-only display shift.
- Saved a full plain-language review in `docs/ACCOUNTING_REVIEW.md` on branch
  `codex/accounting-review`. No live data or application calculations were changed.
- Next: review entry impacts, status denominator, refunds, and period rules with
  the owner before implementing and publishing accounting corrections.
- Owner subsequently confirmed monthly “On track / Over budget” must compare
  spending with the whole month's budget. Preserve that monthly basis; negative
  allowance alongside “On track” is expected.
- Owner also confirmed cashback must leave allowance, status, and the spending
  bar unchanged, just like income.
- Owner confirmed yearly status must use the whole calendar-year budget, allowing
  a high-spending month to be offset by lower spending later in the year. Monthly
  and yearly status are independent. Monthly allowance carry-forward and remaining
  refund/period rules are still under review; no application changes were made.

### 2026-11-14 — Owner password-reset test and public information pages

- Owner reported the normal phone Forgot Password test works. This is an
  owner-reported result, not an independently observed email/reset session.
- Added Privacy Policy, Terms of Use, Support, and Account & Data Deletion routes
  outside the authenticated drawer. Contact email confirmed by the owner as
  `dailybudgethub@gmail.com`.
- Added links on login, sign-up, Settings, and the account-deletion confirmation.
  Policy text reflects the current Firebase, family-sharing, deletion, and
  attribution-cleanup behavior without promising immediate universal erasure.
- TypeScript, lint, whitespace checks, and production Pages-path export passed.
  Parsed exported HTML to verify all four public pages and their navigation links,
  including the links rendered on login and sign-up.
- PR #2 merged as `0696e7e`; Pages run `43582463506` successfully published all
  four pages. Each live route returned HTTP 200 with expected content, contact,
  and navigation links. Inspected the live Support page in signed-out Chrome.
- Signed-in Settings/deletion-dialog link checks on devices and custom-domain
  configuration for `dailybudgethub.com` remain pending. Next priority is core
  budget workflow and calculation testing, with Apple work still deferred.

### 2026-11-14 — GitHub Pages release preparation

- Owner requested publication to the existing Pages URL for phone testing.
- Verified TypeScript, lint, whitespace, and a production export with the real
  `/DailyBudgetApp` base path. Removed an Android app-ID override from the web
  deployment workflow; Auth and Firestore use the existing public project settings.
- PR #1 merged as `652d036`; GitHub Pages workflow run `43581058924` succeeded.
- Live login and recovery routes returned HTTP 200 with the expected new content.
  In shared Chrome, verified recovery navigation from the published login page,
  recovery-page refresh, and empty-email validation.
- Ready for owner phone testing at `https://atashvibe.github.io/DailyBudgetApp/`.
  Actual email delivery, reset completion, and authenticated budget workflows
  remain unverified. No reset messages were sent during this deployment check.

1. Use a dedicated test account to verify authenticated cloud workflows and
   password recovery using `docs/ACCOUNT_RECOVERY_TESTING.md`.
2. Deferred at the owner's request: provider linking so Apple-only users can
   retain the same account and data on Android.
3. Publish the Privacy Policy, deletion information, support page, and Terms using `dailybudgethub.com`.
4. Test the core workflows and account deletion on real devices.
5. Continue iPhone registration and the iOS preview build when the trusted Apple two-factor device is available.
6. Prepare Google Play internal testing and TestFlight after the mandatory beta-readiness gates pass.

## Later Product Work

- Reporting and graphs are planned for the end phases or Version 2.
- Candidate reports include category and budget-area totals, trends, budget comparisons, filters, accessible charts, and possible exports.
- Beta feedback should determine the first reports and whether any advanced reports belong in a paid plan.
