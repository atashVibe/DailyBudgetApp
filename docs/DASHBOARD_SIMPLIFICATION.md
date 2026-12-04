# Dashboard simplification and tracking start — December 4, 2026

The owner approved the layout, a shared admin-editable tracking-start date, and
yearly allowance earned through today before implementation. A later screenshot
requires keeping New entry and Recent entries' existing design. Their fields,
icons, controls, actions, spacing, category/receipt/recurrence behavior and list
rows remain. Only the Amount control adapts its text to fit.

## Visible behavior

1. Budget overview: prominent Allowance Left, spending bar with Today indicator,
   and the existing pace status below the bar. One month/year selector controls
   both summaries. Extra daily labels, subtitle, spent percentage and explanations
   are removed from this card.
2. New entry appears immediately below it, with the same reference design.
3. Recent entries stays next, using its unchanged component.
4. Overall financial summary contains the moved Budget, Spent and Daily Budget
   figures once, under Daily Expenses plan. Existing all-area income, expenses,
   balance, warnings and area breakdown retain their calendar-period calculations.
   The existing calculation help, Details/progress and recovery information are
   available here. The duplicate exhausted-funds text in Overview is removed;
   the existing overall critical warning remains.

## Tracking and calculations

Only `families/{id}.budgetTrackingStartDate` is added to stored configuration.
It is a confirmed local calendar date, not an installation or creation timestamp.
Existing families require one explicit admin confirmation. Until then allowance,
Budget and Spent show Not Set, while entries and overall totals remain available.
New admins confirm the date during the existing setup/review flow; skipping setup
does not silently set it. Admins can edit it in Financial summary or Family settings.
Transactions check current membership/role/family and reject stale conflicting
edits; retrying the same confirmed date is safe. Existing rules already restrict
family changes to admins; no rule/index/Function deployment or permission widening
is required. No production family is assigned a date by this release.

For month or year, active start is the later of tracking start and calendar-period
start. Earned allowance uses inclusive calendar days from active start through
today, minus Daily Expenses net of refunds within those same boundaries. No future
transaction is deducted early. Monthly reset remains; yearly allowance now earns
through today rather than crediting future days. Planned Budget still uses active
days through period end. Spending fill and Today use that same active range.
Calendar-day arithmetic uses UTC ordinals of local date components to avoid DST
errors. Cents, refund credit, income/cashback exclusion and stable daily-area IDs
are retained. Older transactions remain stored and in the existing all-area reports.

Dashboard uses `services/allowancePlan.ts` and `services/budgetPeriods.ts` for the
confirmed-date calculation. The older report calculator API remains compatible;
it is not used as a fallback for an unconfirmed dashboard.

## Amount display

The usual field keeps its 48px height, currency prefix, large centered text and
existing shared input styling. Its font fits the available width down to a readable
size; exceptionally long values wrap and the field grows to keep every character
visible. It never uses ellipsis, a character limit or a hidden horizontal portion.
Formatting pads decimal cents as text, preserving entered large digits instead of
converting them to exponent notation or rounding them for display. Storage and
existing entry validation are unchanged.

## Verification

| Requested check | Evidence |
| --- | --- |
| Overview contains only the approved content | Real component browser checks reject removed labels and assert one bar |
| Spending bar and time marker | Period/date unit cases; browser percentage and Today marker assertions |
| Status remains below bar | Browser bounds comparison |
| Entry immediately below Overview | Real dashboard card-order assertions |
| Recent then Financial summary, with moved figures | Real dashboard order and exact figure checks |
| No unnecessary duplicated figures | Moved figures have a single section; yearly duplicate detail is hidden in yearly view |
| No allowance before tracking | Mid-July, earlier date, missing/invalid/future date, leap/DST and reset tests |
| Accurate shared period selection | Keyboard month/year selection; same earned amount and correct period budgets |
| Entire entered amount visible | Actual input scroll dimensions at 320/390/1280px, up to 120 digits; blur preserves digits |
| Existing records/navigation/functionality | Emulator confirmation/edit/reload/member checks compare original records; reference dashboard, Edit, rules and static startup checks |

Initial local checks: 56 finance/migration/tracking tests, TypeScript/lint, 15
Firestore rule tests, three selected real-dashboard browser cases and production
static login/signup/invitation-startup checks passed. Component screenshots were
inspected. The first local wrapper's static check needed the already installed
Chrome path; rerunning with CHROMIUM_PATH passed. Full CI, publication and signed
APK evidence are recorded in the release PR. Physical-device acceptance remains
separate from the browser/emulator evidence.
