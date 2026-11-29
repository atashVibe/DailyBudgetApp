# Automatic recurring expenses

The entry card has a **Recurring expense** switch for new expense entries. It asks how often (daily, weekly, every two weeks, monthly, every three months or yearly) and for how long (until stopped, a total number of entries including the first, or an inclusive end date). It works for free and Premium families. Premium continues to control receipt attachments.

A start date of today creates the first expense and its schedule atomically. A future date creates only the schedule. There is no financial entry or allowance/spending change before its due date. Posting uses the ordinary expense format and existing accounting calculations; income, cashback and refund behavior is unchanged. A past date is allowed for ordinary entries, but automatic schedules must start today or later.

The creator's IANA time zone is saved and displayed. Travel does not silently change an existing schedule's dates. The existing Firebase hourly maintenance job adds due expenses even when every device is closed. Entries may appear up to an hour after the local day starts; recovery after an outage processes a bounded backlog. January 31 monthly repeats use February's last day, then March 31; yearly February 29 repeats recover February 29 in leap years. Missed due dates are posted on recovery; dates during an explicit pause are skipped when resumed. A count limit counts expenses actually posted, including a first expense created today.

Current family members can expand **Recurring expenses** within the entry card to pause, resume or stop. Resuming adopts the schedule under the current member, preserves its calendar anchor and skips past paused dates. Stop requires confirmation and retains financial history. Editing or deleting a posted occurrence affects only that occurrence, never its future schedule; deleted past entries are not recreated. To change the amount/category/frequency of future repeats, stop the old schedule and create a new one.

Automatic repeats cannot use categories that require individual receipts. Selected receipt files must be removed before enabling repeats; Attach is disabled while scheduling. A receipt can be attached to a posted occurrence afterwards through the ordinary receipt flow. If a category later requires a receipt, becomes archived or changes type, maintenance pauses its schedule before posting another expense. It also pauses if the responsible account is disabled, removed from the family, deleted or loses their app profile. Switching which family is currently viewed does not stop schedules in families where the member still belongs. Another current member can explicitly resume an eligible schedule.

## Authorization, retries and cleanup

`recurringExpenses` and `recurringAccountBlocks` are server-only Firestore collections. `/recurring` and `/recurring/action` use the existing authenticated receipt API, bind the caller to their active family and current membership, and recheck the category/area. All current family members have the same management authority as shared financial entries. Cross-family IDs, forged user IDs and stale management confirmations cannot authorize changes. A revision protects confirmations made against outdated rule details.

Creation uses a stable request UUID and a hash of the normalized settings. The entry and schedule advance in one Firestore transaction using deterministic occurrence IDs. Concurrent API retries and overlapping maintenance executions cannot double-post. Direct clients cannot create generated IDs or add/change recurrence metadata, while ordinary authorized edits/deletes remain allowed. A new request with different settings is a distinct schedule, so check the recurring list before deliberately starting another after an uncertain response.

Account receipt-cleanup also pauses owned schedules and removes that account's attribution from schedule records before the existing account-deletion flow proceeds. A 24-hour hashed UID fence blocks create/resume races from another tab during deletion, then expires in maintenance. A rule explicitly adopted by another member continues. Orphan cleanup scans all schedule states in bounded pages and removes records after their family is deleted. No new email or store credentials are required; existing invitation delivery and store purchase settings remain unchanged.

## Validation and deployment order

Calendar unit tests cover month ends, leap days, DST, quarter-hour zones and resume anchoring. Isolated emulator integration tests cover first/future posting, concurrent API/cron retries, deletion of occurrences, inclusive dates, local midnight, pause/resume/stop, category/receipt and owner changes, family isolation, account cleanup, orphan cleanup, protected Firestore metadata and HTTP authentication. Browser checks cover frequency/duration, future scheduling without spending, management, today's first entry, editing a single occurrence and receipt/type eligibility. Emulator checks do not prove a production scheduler invocation or physical-device OAuth/native behavior.

Publish the Google/signup fix independently (PR #24). **Deploy the recurring backend before merging its frontend.** From the owner's authenticated Cloud Shell, use the exact reviewed commit recorded in the PR, install Node 24, then:

```bash
cd ~/DailyBudgetApp-receipts
git fetch origin codex/recurring-expenses
git switch --detach REVIEWED_COMMIT_SHA
npm ci --prefix functions --engine-strict
npx --yes firebase-tools@15.36.0 deploy --project dailybudget-35c26 --only firestore:rules,firestore:indexes,functions:receipts:receiptsApi,functions:receipts:receiptMaintenance
```

`REVIEWED_COMMIT_SHA` is documentation notation, not a command to copy unchanged; the release handoff supplies the actual hash. Wait for **Deploy complete** and both new recurring indexes to be ready, then merge/publish the matching frontend through GitHub Pages. Only the existing receipt API and maintenance functions need updating; no invitation mail or store function redeployment is necessary. Older clients remain compatible.

For live acceptance: create a small future daily expense with two total entries in a disposable family, close every device, and verify a single due entry later (allow the hourly check). Confirm its local due date, amount, count and next date with a second member. Pause before the second due date and verify no further expense is added; resume/stop explicitly and check history remains. Never mark the live automatic posting gate complete solely from simulator tests or a successful deployment.
