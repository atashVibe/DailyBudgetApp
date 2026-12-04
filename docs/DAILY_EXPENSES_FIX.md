# Family Budget: independent daily allowance — December 3, 2026

## Result and root cause

The dashboard previously removed `budgetAreaId` when preparing report entries and
passed family-wide monthly/yearly spending to the daily allowance card. Consequently,
an expense in any custom area changed the daily allowance, recovery days and status.
Daily reporting now filters by the daily area's stored document ID before passing
totals to the unchanged allowance/rollover calculator. A separate financial overview
aggregates the complete ledger once and reports area subtotals.

The requested example yields a $30 daily allowance, $12 spent today, $18 daily
allowance remaining, $512 overall expenses and $4,488 remaining from $5,000 income.
The existing accumulated monthly allowance remains separate from today's $30 plan:
it still grows each day and resets monthly. Annual daily-area status keeps earlier
months and the original full-year/leap-year basis. Income and cashback do not fund
the daily allowance; daily-area refunds retain their existing spending reversal.

## Data and identity

- Only **Daily Expenses** is predefined. Optional custom areas keep user-entered names
  and the existing business starter categories.
- `setup.dailyAreaId` is authoritative. `isDailyExpenses` marks the area; mutable
  `isDefault` still controls the preferred area for entering transactions.
- A current family admin's first dashboard/setup visit adopts the legacy **Daily
  Life** area, changes its canonical name and saves its ID. Entries, category IDs,
  customizations, custom areas, income answers and preferred entry default stay intact.
- Names are a compatibility fallback when an older family has no saved ID or role
  marker. An unrelated custom default is never assumed to be the daily area. If no
  daily area can be identified, admins create one with a deterministic ID; reserved
  setup IDs are reused. Transaction retries do not create duplicate areas/categories.
  A family revision guards concurrent initialization; only existing documents from
  the authorized family query are read directly, preserving missing-document rules.
- Members resolve/display legacy daily areas without new write permissions. Creation
  or restoration of a missing daily area requires an existing family admin under
  the existing authorization rules.
- Daily Expenses cannot be renamed or archived through the app. Custom-area actions
  and the entry-default preference remain available.
- The entry subscription observes every document, so changes to older entries also
  update both summaries. Accounting does not require `createdAt`; recent entries are
  sorted separately. Archived, unknown and unassigned areas remain in financial totals.

## Optional income and financial accounting

The financial overview defaults to the current calendar month and can show the
calendar year. A configured expected monthly plan supplies income (twelve times
the plan for the year). Without a plan, recorded income in that period supplies it.
The plan and recorded salaries are never added together. Cashback is reported and,
when income information exists, included in total income. Expenses are net of
refunds, preserving the existing transaction treatment. All arithmetic uses cents.

`Remaining overall balance = total income − total expenses across all areas`.
Warnings are red at 90% of available income and critical at 100% or more. An
exhausted overall balance displays a critical warning and an explicit explanation
beside any positive daily allowance that the allowance is a plan rather than funds.
The daily calculation is unchanged by the warning.

Missing income is `null`, displayed as **Not Set** for income/balance, and produces
no income-based deficit or warning. An empty income-plan array removes the plan.
An explicitly entered zero remains a real amount and enables the appropriate
critical warning. Registration, setup deferral and ordinary entries do not require
income. Adding/removing an income plan or transaction updates this behavior
automatically; removing a plan does not delete existing income transactions.

## Changed files

Accounting, identity and persistence:

- `services/reports.ts`
- `services/budgetAreaIdentity.ts` (new)
- `services/budgetAreas.ts`
- `services/incomePlan.ts` (new)
- `services/familySetup.ts`
- `services/seedFinanceData.ts`
- `constants/defaultFinanceData.ts`
- `models/finance.ts`

Existing UI and guidance:

- `app/(drawer)/dashboard.tsx`
- `app/(drawer)/help.tsx`
- `app/admin-setup.tsx`
- `app/components/BudgetSummaryCard.tsx`
- `app/components/FinancialSummaryCard.tsx` (new)
- `app/components/QuickStartGuide.tsx`
- `app/components/settings/BudgetAreasSection.tsx`

Tests and test commands:

- `.github/workflows/test-receipts.yml` (runs finance browser checks in CI)
- `package.json`
- `tests/finance.test.mjs`
- `tests/budget-area-migration.test.mjs` (new)
- `tests/finance-ui-fixture.tsx` (new)
- `tests/run-finance-ui.mjs` (new)
- `tests/invitations-ui.spec.mjs`
- `tests/receipt-ui.spec.mjs`
- `tests/recurring-ui.spec.mjs`

Documentation:

- `README.md`
- `docs/FAMILY_SETUP_HELP.md`
- `docs/APP_ARCHITECTURE.md`
- `docs/DATABASE_STRUCTURE.md`
- `docs/PROJECT_LOG.md`
- `docs/DAILY_EXPENSES_FIX.md` (this report)

## Validation

- `npm run test:finance`: **44 passed**, including original accounting cases,
  area isolation, expense add/edit/delete/reassignment, rollover, income absence,
  explicit zero, thresholds, totals counted once, legacy adoption, retries, data
  preservation, custom defaults and authorization checks. Persistence tests exercise
  the actual service code against an isolated in-memory transaction adapter.
- `npm run test:finance:browser`: **passed** in installed Chrome. Real summary
  components with synthetic props cover the example, missing/zero income,
  red/critical warnings, expense changes, keyboard period switching and no horizontal
  overflow at 320/390/1280px. Screenshots were visually inspected.
- `npm --prefix functions test`: **24 passed**.
- `npx tsc --noEmit`: **passed**.
- `npm run lint`: **passed**.
- `npx expo export --platform web`: **passed**.
- `git diff --check`: **passed**.

The existing emulator suites' Daily Expenses selectors/expectations were updated;
those complete Auth/Firestore/Storage suites were not run locally because Java is
unavailable. The new component checks and transaction-adapter tests do not establish
native-device behavior or a deployed Firestore migration. No production accounts,
ledger entries, security rules or backend services were changed during testing.

## Delivery state

Local branch: `codex/separate-daily-expenses`, based on `5c0b9b6` in
`atashVibe/DailyBudgetApp`. The visible name remains **Family Budget**. Repository,
package, installation, link and Firebase identifiers keep their existing names.
The owner authorized deployment after local validation. Publication proceeds through
the pull request verification workflow and the existing GitHub Pages deployment;
the PR and Actions runs provide the publication status and deployment commit.
