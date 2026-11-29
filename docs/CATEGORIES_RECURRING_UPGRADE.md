# Categories and family recurring transactions

## Owner decisions and data review — November 29, 2026

Reviewed the existing category documents, canonical entry types, receipt drafts, recurring rules, authenticated API and hourly maintenance before implementation. The owner resolved the three architecture decisions: every current family member manages the family's schedules; receipt-required occurrences stay pending until a receipt is attached; the administrator explicitly enables mandatory recurrence on expense categories. Category names such as Subscriptions do not activate a rule automatically. Forecasts are separate from actual spending.

The recurring toggle was absent on the public website because PR #25's backend and frontend had not been released. This work extends that same implementation, rather than creating a second scheduler. It includes the published iPhone invitation polish from main. Invitations remain available through Family settings; their drawer shortcut is hidden.

## Resulting behavior

- The category chooser shows expense categories without a repeated Expense suffix, then a divider and the built-in Income, Refund and Cashback choices. Those choices require a budget area but no expense category or administrator setup. Income can repeat; refunds and cashback remain one-off transactions.
- Administrators manage expense categories only, including icons, archive, required receipts and the new Require recurring transactions switch. Existing receipt-plan restrictions still apply. A flagged category forces recurrence on, defaults to Monthly and requires a valid period. Ordinary entry creation is also blocked server-side for such a category.
- Recurring Expenses is a dedicated family page. It shows active and ended schedules, descriptions/categories, amounts, periods and next dates. End requires confirmation and preserves history. Restart confirms the amount, keeps the original schedule ID, skips inactive dates and resumes indefinitely. Edit changes future amount, interval, next date and description, leaving posted and already-pending occurrences unchanged.
- Receipt-required due occurrences appear in Pending receipts with no financial entry. Any current member with receipt access can attach the original and complete the entry. The hourly worker can finish it if the app closes after upload. Ending a schedule keeps already-due pending occurrences available. A finite count includes scheduled occurrences, whether posted or pending.
- The upcoming-month forecast includes active schedules only, displaying expense and income totals separately. It does not enter actual reports, monthly/yearly status or allowance calculations. Existing accounting is unchanged: income and cashback have zero spending impact; refunds reduce net spending; monthly and yearly status use their whole-period budget.

## Backward-compatible storage changes

No bulk migration, category deletion, reseeding of existing families or historical transaction rewrite is required. New-family defaults contain only expense categories; the three built-in types are supplied by the UI.

Existing category IDs and old income/refund/cashback category records remain intact. History resolves archived category names. Editing a legacy transaction preserves its old category reference when its type/area stays the same. The optional category `requiresRecurrence` flag defaults to false and only changes when an administrator opts in.

Existing `recurringExpenses` rules retain their IDs, request hashes and relationships. Missing `type` means expense. Optional `anchorDate`, `calendarIndex`, `generatedCount`, receipt state and mutation metadata extend the old format. A separate calendar position and monotonic occurrence sequence prevent cadence edits from reusing an old entry ID. Creation supports replay of the original normalized request hash.

The new private `recurringPendingEntries` collection stores due snapshots, not financial entries. Only authenticated server operations expose current-family records or commit them after verifying a ready original. `hasReceipt` permits bounded, paginated recovery work. Existing receipt quotas, locking, membership checks and private Storage access apply. Account cleanup scrubs personal attribution, and orphan cleanup removes pending records when the family is deleted.

Firestore deployment adds two recurring-rule indexes, two pending indexes and a receipt transaction/status index. See `firestore.indexes.json`. These must be ready before publishing the frontend. Existing collection indexes are retained.

## Verification and release boundary

The focused recurring integration suite passes 30 checks, including concurrent retries, calendar boundaries, legacy request replay, income, future-only edits (including unchanged month-end anchors on amount-only edits), End/Restart, family isolation, pending receipts and cloud completion after upload. The browser suite covers the owner's 13 scenarios across normal/default entry types, administrator flags, management, historical preservation and a real emulator original upload. Broader regression/export and exact-head CI results are recorded in the final PR handoff.

All automated cloud tests use the isolated demo project, not production accounts or receipts. JavaScript exports do not prove native builds or physical-device OAuth. Live due posting with devices closed and physical iPhone/Android acceptance remain release checks.

**Earlier PR #25 deployment instructions pointing to `18cbebf` are superseded.** Deploy the final reviewed commit's receipt API, maintenance worker, rules and indexes from the owner's authenticated Cloud Shell, then merge/publish its matching frontend. This workspace cannot deploy to the owner's Firebase account. Do not change SMTP secrets, store configuration or the Milestone 2 tag for this feature.
