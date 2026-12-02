# Family admin setup and Help

New family creators see four steps after email signup or after creating a family with an existing/Google sign-in:

1. Optionally add named expected monthly income sources and amounts.
2. Confirm the daily family budget.
3. Choose daily expenses only, or add a named business area with the existing seven business starter categories.
4. Review and save.

The owner explicitly chose **expected monthly income**, not received-income transactions. The plan is stored on the family document and is shared under the existing family read rules. It never creates entries, changes spending, increases the allowance, or changes monthly/yearly status. Positive money amounts accept up to two decimal places. Sources and business names are limited to 80 characters; at most 20 sources can be saved.

Only active admins of their current family can save. Membership/profile/family are checked again inside the Firestore transaction, and existing rules enforce family-admin writes. No new endpoint, rules deployment, index or production data migration is required. Existing families are not prompted automatically. Admins can reopen **Family settings → Family setup and income plan** to change answers.

New families have a `setup.version: 0` marker and a reserved `dailyAreaId`. Saving setup creates Daily Life and its eight categories alongside the optional business area, income plan and budget in one transaction. **Set up later** creates the daily defaults and marks setup deferred in one transaction, so the dashboard remains usable. The existing four-step quick guide remains available from settings; completing admin setup marks that guide seen to avoid showing two guides in succession.

`setup.dailyAreaSeeded` and the saved `businessAreaId` prevent duplicates on retry, reload, or reopening. Reusing a business does not reset customized categories or reactivate an archived area. Turning business use off retains the area's entries/categories and explains how to archive it. A failed save keeps form answers available for retry; no local-only success is reported.

**Help** is available in the menu and Family settings. Searchable, collapsed topics cover setup/income, allowance/status, entries, areas/categories, receipts, recurring expenses, invitations, leaving/deletion, Premium/storage and sign-in/connection recovery. It uses shared controls, typography, green tokens and accessible expand/collapse states. Support links to dailybudgethub@gmail.com.

Validation and publication evidence are recorded in the feature PR. Tests use isolated Firebase demo emulators, never production accounts or budget records. Browser-engine checks do not establish physical-device or native-store behavior. Existing accounting, invitations, receipts, subscription verification, release tags and backend identifiers are unchanged.
