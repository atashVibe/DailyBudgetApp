# Family admin setup and Help

New family creators see four steps after email signup or after creating a family with an existing/Google sign-in:

1. Optionally add named expected monthly income sources and amounts.
2. Confirm the daily family budget.
3. Choose daily expenses only, or add a named business area with the existing seven business starter categories.
4. Review and save.

The owner chose **expected monthly income** for setup. The plan is stored on the family document and shared under the existing family read rules. It never creates entries or changes the independent Daily Expenses allowance, spending, or monthly/yearly budget status. It now enables the separate overall financial balance and warnings. A plan takes precedence over recorded income so the same salary is not counted twice. Without a plan, income entries in the selected period can supply the income total. Without either, income and balance show **Not Set** and income-based warnings are disabled. Zero income is an explicit value and is accepted; an empty plan is missing income. Amounts accept up to two decimal places. Sources and business names are limited to 80 characters; at most 20 sources can be saved.

Only active admins of their current family can save. Membership/profile/family are checked inside the Firestore transactions, and existing rules enforce family-admin writes. No new endpoint, rules deployment, index or bulk production migration is required. Existing families are not prompted automatically. Admins can reopen **Family settings → Family setup and income plan** to change answers. Turning income off removes the plan; any remaining recorded income still counts as entered income information.

New families have a `setup.version: 0` marker and a reserved `dailyAreaId`. Saving or deferring setup first ensures **Daily Expenses** and its eight categories in an idempotent transaction, then saves the setup or deferral in a second transaction. A failed second step can safely be retried; daily defaults are not duplicated. Existing family admins adopt the legacy daily area when opening the dashboard, preserving its document ID, entries and customized categories. Members can resolve and display the legacy area without writes. The existing four-step quick guide remains available from settings; completing admin setup marks that guide seen to avoid showing two guides in succession.

`setup.dailyAreaSeeded` and the saved `businessAreaId` prevent duplicates on retry, reload, or reopening. Reusing a business does not reset customized categories or reactivate an archived area. Turning business use off retains the area's entries/categories and explains how to archive it. A failed save keeps form answers available for retry; no local-only success is reported.

**Help** is available in the menu and Family settings. Searchable, collapsed topics cover setup/income, allowance/status, entries, areas/categories, receipts, recurring expenses, invitations, leaving/deletion, Premium/storage and sign-in/connection recovery. It uses shared controls, typography, green tokens and accessible expand/collapse states. Support links to dailybudgethub@gmail.com.

Validation and publication evidence are recorded in the feature PR. Tests use isolated Firebase demo emulators, never production accounts or budget records. Browser-engine checks do not establish physical-device or native-store behavior. Existing accounting, invitations, receipts, subscription verification, release tags and backend identifiers are unchanged.
