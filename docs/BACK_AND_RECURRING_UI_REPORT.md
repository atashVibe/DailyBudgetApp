# Back navigation and recurring UI

## Result

Back dismisses open dialogs, menus and expanded sections before navigating through visited screens. Dashboard is the floor: once its controls are collapsed, Back stays there. Sign-out confirmation opens only from an explicit Sign Out action. The approved header places a 44px Back target beside the existing menu. Existing busy-dialog guards remain active.

Recurring frequency and duration use two columns, wrapping to one at very narrow widths. Full option text wraps rather than being clipped. The existing explanation and entry hint are available through the shared info icon beside “Recurring”; outside press or Back dismisses the popup. Values, validation, scheduling and save callbacks are preserved.

Family settings places the existing “+ Add category to [area]” action immediately below the expanded area heading, before its categories. Its existing admin condition, callback and styling are unchanged.

The shared React Native implementation serves web, Android and iOS. No dependency was added.

## Files changed

Navigation and shared presentation:

- `app/_layout.tsx`
- `app/(drawer)/_layout.tsx`
- `app/(drawer)/help.tsx`
- `app/(drawer)/premium.tsx`
- `app/(drawer)/receipt-storage.tsx`
- `components/AppBackButton.tsx` (new)
- `components/BackNavigation.tsx` (new)
- `components/uiBackStack.ts` (new)
- `hooks/useBackDismiss.ts` (new)
- `hooks/useDashboardBack.ts`
- `components/SignOutConfirmation.tsx`
- `components/CategoryIconLibrary.tsx`
- `components/DashboardDisclosure.tsx`
- `app/components/common/SettingsSheet.tsx`
- `app/components/QuickStartGuide.tsx`
- `app/components/BudgetSummaryCard.tsx`
- `app/components/BudgetTrackingSection.tsx`
- `app/components/FinancialSummaryCard.tsx`
- `app/components/RecentEntriesList.tsx`
- `app/components/settings/AccountSection.tsx`
- `app/components/settings/BudgetAreasSection.tsx`

Recurring and category layout:

- `components/RecurringInformation.tsx` (new)
- `app/components/RecurringExpenseFields.tsx`
- `app/components/ExpenseEntryForm.tsx`
- `app/components/common/FormToggle.tsx`
- `app/components/common/AppPicker.tsx`
- `app/components/settings/CategoriesSection.tsx`

Verification and documentation:

- `tests/receipt-ui.spec.mjs`
- `tests/invitations-ui.spec.mjs`
- `tests/recurring-ui.spec.mjs`
- `tests/ui-back-stack.test.mjs` (new)
- `.github/workflows/test-receipts.yml`
- `docs/ROADMAP.md`
- `docs/BACK_AND_RECURRING_UI_REPORT.md` (this report)

## Scope and verification

Backend services, Firebase configuration and rules, database operations, accounting, recurrence calculations and dependency manifests have no diff. Source comparisons also verify unchanged pre-render state/effects/actions in the entry form, recent entries, tracking settings, category settings and account settings, apart from the added presentation-only Back dismissal registrations. Existing auth confirmation and save/delete actions are preserved.

Automated coverage includes Back priority and busy dialogs, browser Back/Forward, root Dashboard behavior, drafts and receipts, explicit sign-out, multiple visited screens, expanded budget areas, Add category placement, recurring values/save behavior, info-popup dismissal, and 320/360/430/1280px layouts. The existing compact 360x640 Dashboard test remains in place. Financial regression and presentation checks, TypeScript, lint and all-platform export are also run before deployment.

No requested feature was skipped. Signed-in Android physical Back and iOS device interaction still need a real-device acceptance check; browser results and platform exports do not establish those device results. Existing in-guide and setup-wizard step controls keep their step behavior. No production test account or financial record is created for verification.

This behavior supersedes the historical Dashboard Back/sign-out confirmation described in `RECEIPT_NAVIGATION_FIXES.md`.

## Android Back correction — December 20, 2026

PR #41 replaces the native root listener with a listener owned by each focused drawer screen. Both hardware Back and the header arrow read the drawer's current history. They consume Back at Dashboard, dismiss temporary UI first and jump to Dashboard when a directly entered screen has no drawer history. Parent authentication history cannot be mistaken for previous app screens. Existing explicit sign-out confirmation remains unchanged.

The correction touches `app/(drawer)/_layout.tsx`, `components/AppBackButton.tsx`, `components/BackNavigation.tsx`, new `components/NativeDrawerBackGuard.tsx` and `components/nativeBack.ts`, `hooks/useBackDismiss.ts`, `hooks/useDashboardBack.ts` and new `hooks/useDrawerBack.ts`. Tests add a synthetic Expo navigation fixture in `tests/native-back-fixture.tsx`/`tests/native-back-app`, an Android UI runner in `tests/run-native-back.mjs`, native policy cases in `tests/ui-back-stack.test.mjs` and repeated browser Back coverage in `tests/recurring-ui.spec.mjs`.

Source `e147da6` passed TypeScript, lint, seven Back policy/priority tests and all-platform export. An isolated Android API 35 emulator exercised the actual production Back components/hooks through 20 system Back presses and three header Back presses. It covered repeated Back with login history, expanded Dashboard controls, dropdowns, native popups, drawer dismissal, visited-screen history, cancellation of explicitly opened sign-out and direct entry to Settings using both Back controls. All passed, with no application error logs. The fixture uses synthetic screens and login state, with no production account or financial records.

Calculations, authentication actions, data services, Firebase configuration/rules and dependency manifests are unchanged. The existing roadmap regression remains open for acceptance on the affected physical phone; the emulator result does not establish that device result.

### Owner phone acceptance follow-up

After receiving the beta-9 APK, the owner confirmed: “I installed the update and Back works now.” This closes the reported Android Back regression and supersedes the pending-phone status immediately above. The accepted artifact is version code 9, EAS build `6c1124bc-450a-4e4e-b9ba-6fef9bfe9adf`, source `e147da6`, preserving the existing package and signing certificate. The phone model and a per-control/per-case matrix were not supplied. Do not treat this acceptance as evidence for unrelated workflows or iOS testing.
