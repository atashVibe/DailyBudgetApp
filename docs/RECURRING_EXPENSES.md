# Automatic family recurring transactions

New expenses and income can repeat daily, weekly, every two weeks, monthly, every three months or yearly. Duration is until ended, a number of scheduled transactions (including the first), or an inclusive end date. This feature works for free and Premium families; receipt upload still follows family-plan access.

A start date of today creates the first occurrence atomically with the schedule. Future starts create only a schedule. Receipt-required occurrences stay Pending until an original is attached and verified, without changing spending or allowance. Optional first-day attachments also use this safe staging. Attachments for future occurrences are supplied when due.

The saved IANA time zone controls the schedule even after travel. Existing hourly Firebase maintenance processes due items while every app is closed, with bounded outage recovery. January 31 monthly schedules use the last day of February and return to March 31. Leap-year and daylight-saving dates are handled by the shared calendar. Actual posting uses the existing entry types and unchanged accounting.

## Family management

Every current family member can use **Recurring Expenses** from the menu or entry-card link. The page shows active and ended schedules, receipt-pending occurrences and a separate upcoming-month forecast. The forecast contains only active schedules, separates expenses from income and never changes actual budget totals.

End requires confirmation, stops future generation and keeps history and already-due pending items. Restart keeps the original rule ID, confirms an optional new amount, skips inactive dates and runs until ended. It schedules strictly after today, avoiding a second transaction for the restart day. Edit changes future amount, frequency, next date and description. Already-generated financial and pending snapshots stay unchanged. A cadence change starts a new calendar segment at the chosen future date. Editing/deleting one posted entry does not alter the schedule or recreate deleted occurrences.

Unavailable categories/areas, removed or disabled responsible accounts and missing profiles pause future generation. Another current member can explicitly restart an eligible schedule and take responsibility. Viewing another family does not pause schedules in families where membership remains active. Receipt-required categories create pending snapshots instead of pausing.

Administrators opt into mandatory recurrence on individual expense categories. The entry form forces the switch on and defaults to Monthly; server rules also prevent one-off creation in flagged categories. Existing transactions remain editable. No category-name inference or automatic change to existing Subscriptions categories occurs.

## Retries, privacy and history

Rules, pending occurrences and account-deletion fences are server-only collections. Authenticated API operations recheck active family and current membership. Confirmations carry a revision; future edits/restarts carry stable request IDs. Cross-family IDs and stale confirmations cannot authorize mutations.

Creation and posting use Firestore transactions and deterministic monotonic occurrence IDs. Overlapping workers and repeated client requests cannot double-post. Cadence edits keep unique sequence numbers separate from calendar positions. Direct clients cannot forge generated IDs or recurrence metadata. A genuinely new creation request creates a distinct schedule; check the list before intentionally starting another after an uncertain response.

Any current member with receipt access can fulfill a pending item. The receipt service verifies the original and enforces existing quotas and family locks. Completion creates its financial entry once, including after an interrupted upload session; deleting that later entry does not allow a second completion. Hourly recovery checks saved receipts in bounded pages. Pending occurrences do not expire as ordinary unfinished one-off drafts do.

Account deletion pauses owned schedules, scrubs personal attribution and uses a 24-hour hashed fence to prevent another tab from restarting work during deletion. Family records and history remain shared. Bounded orphan cleanup covers all schedule states and pending records after family deletion. No new credentials or services are required.

## Deployment and acceptance

See [the category and recurring upgrade](CATEGORIES_RECURRING_UPGRADE.md) for compatibility details and validation. **Deploy the reviewed backend before merging/publishing the matching frontend.** The release handoff supplies a concrete tested commit:

```bash
cd ~/DailyBudgetApp-receipts
git fetch origin codex/recurring-expenses
git switch --detach REVIEWED_COMMIT_SHA
npm ci --prefix functions --engine-strict
npx --yes firebase-tools@15.36.0 deploy --project dailybudget-35c26 --only firestore:rules,firestore:indexes,functions:receipts:receiptsApi,functions:receipts:receiptMaintenance
```

Use Node 24. Replace the documented placeholder with the reviewed hash supplied in the handoff. Wait for Deploy complete and all five relevant new indexes to be ready (two recurring, two pending, one receipts). This updates only the existing receipt API and hourly worker. SMTP, invitation/store functions, secrets and the Milestone 2 tag are unchanged.

For live acceptance, use a disposable family: create a small future daily schedule, close all devices, then verify exactly one due entry after the hourly worker runs. Repeat with another member and a receipt-required category: due items must stay pending, then post once after an original is saved. Check End, Restart, future edits, historical amounts and the separate forecast on iPhone and Android. A deployment or emulator result alone does not close this live acceptance gate.
