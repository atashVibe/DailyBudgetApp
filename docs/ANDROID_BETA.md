# Family Budget Android beta — December 4, 2026

## Current handoff — December 20, 2026

### Android report download follow-up

The owner confirmed that the Business Tax Summary PDF downloads on PC, but the installed Android app showed the generic connection/family-access error. The shipped save helper called `Blob.arrayBuffer()`, which the native Blob lacks. The earlier report-control and startup checks did not exercise this real file-saving step. The failure was reproduced with the native SDK and a synthetic PDF.

The fix keeps the shared save helper, uses native `FileReader.readAsDataURL` and the existing filesystem's binary base64 write, and retains account/selection checks immediately before creating a file. Report errors now distinguish download/authentication from local save/share failures without displaying raw provider details. Normal receipt view/save behavior and web downloads are retained; no dependency, backend, data, budget-calculation or layout change is required. The newest fixed APK and real native save/share verification are recorded in the implementation PR and [Android releases](https://github.com/atashVibe/DailyBudgetApp/releases). Physical-phone acceptance remains separate from emulator checks.

Category Spending shipped in [Android beta 12](https://github.com/atashVibe/DailyBudgetApp/releases/tag/android-beta-category-spending-v12), preserving the existing Back fix. The next approved update adds **All budget areas** filtering and **Reports → Business Tax Summary**, including a current-year default and PDF export for one budget area. The latest verified report APK, matching source, build and checksum are recorded in the implementation PR and [Android release list](https://github.com/atashVibe/DailyBudgetApp/releases). Install the newest published report APK over the existing app; do not uninstall it. Build/export/emulator evidence is distinct from acceptance on the owner's phone. The beta-9 link below is the previously phone-accepted Back checkpoint; it predates both reports.

Historical Back checkpoint: [Family Budget Android beta 9](https://github.com/atashVibe/DailyBudgetApp/releases/download/android-beta-back-v9/Family-Budget-beta-v9.apk). The report release above supersedes it; the version-2/version-3 checkpoints below are historical. Keep the existing installation and data.

The owner installed beta 9 and confirmed: “Back works now.” PR #41 fixes Back at the collapsed Dashboard and direct-entry drawer history; sign-out still requires its explicit action. The source is `e147da66e72260cbbe01101756329323bb1744e9`, EAS build `6c1124bc-450a-4e4e-b9ba-6fef9bfe9adf`, version `1.0.0`/code `9`, package `com.atashvibe.dailybudget`. The APK uses the existing signing certificate, targets API 36, and passes 16 KB ZIP/64-bit ELF alignment checks. Native Back checks used the production handlers on an Android API 35 emulator; the signed artifact also installed/launched/reopened successfully. No production account was used for automated checks.

The public APK download was verified without authentication: 120,633,670 bytes, SHA-256 `a880bf859218c0f0fbb6366fb2e968ba231fba3553a57f764d8f45ae0a955f60`. The release asset has a stable [release page](https://github.com/atashVibe/DailyBudgetApp/releases/tag/android-beta-back-v9).

The owner has prioritized reports before Play preparation. The unsubmitted Play build `be72a52b-e102-401e-b7cc-4271fa520d4c`, version code 10, was canceled. Beta 9 is not a Play Internal Testing release.

## Historical Google account-selection update

Install the **version code 3** update from
[build 2c7c8d39-0fdc-4575-99ae-e642090acbba](https://expo.dev/accounts/atashvibe/projects/DailyBudgetApp/builds/2c7c8d39-0fdc-4575-99ae-e642090acbba)
when it reports Finished. It contains source `d1695ae`, uses the existing signing
key and package, and can update the installed beta. The version-code-2 APK below
is the original checkpoint and does not include this fix.

Normal sign-out previously cleared Firebase only, leaving Google's selected
account cached. Explicit native Google login now clears that selection before
requesting a credential, including after upgrading from the older APK. Regular
and invitation sign-out clear both sessions. Cancelling account selection keeps
the app signed out and allows retry. Same-user deletion reauthentication keeps
its separate credential path. Saved Firebase persistence on ordinary reopen is
unchanged. No Firebase backend or provider configuration deployment is required.

Seven regression tests cover cached-account replacement, successive choices,
dual sign-out, provider-cleanup failure, cancellation/retry, reauthentication,
missing credentials and web sign-out. TypeScript, lint and diff checks pass.
The full existing CI and signed build verify this release separately; real phone
account selection must still be confirmed by the owner after installing it.

## Original build and identity (historical)

The existing Expo owner `atashvibe` is authenticated. The December 4 preview build was
[d7c9aa8b-f9df-43c6-be62-9163e7a42e38](https://expo.dev/accounts/atashvibe/projects/DailyBudgetApp/builds/d7c9aa8b-f9df-43c6-be62-9163e7a42e38),
from source `803ab5cf8430ad5165ddb8c80bd17bc0cc062afa`, version `1.0.0`, Android
version code `2`. It uses the existing remote signing key; `--freeze-credentials`
prevented replacing signing credentials. The app remains Family Budget with
package `com.atashvibe.dailybudget`, Expo project
`ea0aacef-0a9f-4e46-b0a1-54b8317cc95b`, and the existing Firebase project.

The preview and production environments were missing `EXPO_PUBLIC_RECEIPTS_API_URL`. Both now use the
existing deployed API at
`https://us-west1-dailybudget-35c26.cloudfunctions.net/receiptsApi`. No private key
or password belongs in an `EXPO_PUBLIC_*` setting. The existing Firebase client
configuration was preserved. No paid purchase setting was enabled.

## Install on an Android phone

1. Open the newest published report APK from the release list at the top of this file on the test phone.
   Download the APK.
2. Open the downloaded APK and follow Android's installation prompts. This is a
   direct-install private beta. Google Play distribution is a separate step.
3. Open **Family Budget**, sign in with the intended account, and confirm the
   expected family is selected. If Android reports a signature conflict, keep the
   existing installation and report the exact message before changing it.

The Expo artifact expires on December 18, 2026. A workspace copy is kept in the
ignored `.expo/Family-Budget-beta-803ab5c.apk` file.

## Original verified artifact (version 2, historical)

Build status **FINISHED**, completed `2026-12-04T09:44:18.515Z`.
[Download the signed APK](https://expo.dev/artifacts/eas/m2xGaYGNioC9N_4kXEzx4A-nObVO_lk4LkXtV0_JpYY.apk).
The APK is 120,605,910 bytes; SHA-256:
`8ec08b87ad871119452c722e0a4e6d3d447166da6cedeed43168a842f7310a08`.

Android SDK `apksigner` verified the signature. Its SHA-1 signing fingerprint
`7b6620e77eaad2d12b69d2c26ffb39185e6bc06a` matches the existing Firebase Android
registration. Manifest inspection verified launcher label **Family Budget**,
the preserved package, version `1.0.0`/code `2`, minimum API 24 and target API 36.
The APK includes ARM64, ARMv7, x86 and x86-64 binaries. Read-only `zipalign -c -P 16`
passed, and all 48 packaged ARM64/x86-64 shared libraries have ELF LOAD alignment
of at least 16 KB. These checks follow the
[Android alignment guidance](https://developer.android.com/guide/practices/page-sizes);
they do not replace a run on actual 16 KB hardware or Play's checks.

The APK installed successfully in an isolated Android 16/API 36.1 emulator. The
native Family Budget sign-in screen rendered, a force-stop/reopen returned to
sign-in, and native deep links opened Privacy, Account & data deletion and Terms.
No app-process AndroidRuntime/ReactNativeJS error logs were present during these
checks. Native login and privacy screenshots were inspected. No account was
created or signed in; signed-in persistence, Google account selection, family
sharing and all physical-device rows below remain pending.

## Phone acceptance rehearsal

Use spare accounts and a test family for destructive or sharing checks. Do not
delete an owner's real account or use a real payment to exercise these checks.

| Check | Expected result | Physical-device result |
| --- | --- | --- |
| Back at the collapsed Dashboard | Stays on Dashboard; no sign-out prompt. | Owner installed beta 9 and confirmed Back works; individual control/case breakdown not supplied. |
| Sign in, fully close, reopen | The correct account/family returns without a permanent spinner. | Pending |
| Daily Expenses and another budget area | Daily allowance/rollover stays independent; the overall month/year totals include both areas. | Pending |
| Optional income | Unset income shows Not Set; explicit zero stays zero; planned income is not counted again as actual salary. | Pending |
| Edit/delete/reassign an entry | Recent entries and the corresponding allowance/overall totals refresh consistently. | Pending |
| Two members on separate phones | Invitation joining and synchronized entries work; leaving/removal ends access; unrelated accounts cannot read the family. | Pending |
| Receipt originals | An eligible test family can upload, open, download and export the original; another current member can access shared receipts. | Pending |
| Recurring entries | A due occurrence posts once while both phones are closed; required-receipt occurrences stay Pending until completed. | Pending |
| Delete a spare account | Same-account confirmation is required, sole-admin protection holds, and another member keeps shared financial history/originals. | Pending |

Email delivery must be checked in a real test inbox. A server accepting mail is not
proof of delivery. Google sign-in must be exercised on the phone, including account
confirmation before deletion. Emulator checks do not stand for these results.

## Google Play handoff

The owner previously confirmed a personal Play Console account. Account
verification, app record, production-access requirements, Play signing, listing
and declarations still need direct inspection. A production-profile AAB needs an
incremented version code before upload; its public receipt API address is already
configured. The direct-install preview APK is not an uploaded Play Internal Testing release.
Keep purchasing disabled until actual store configuration and sandbox/device
lifecycle checks pass. Apple delivery and advanced reports remain deferred.
