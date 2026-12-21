# Family Budget reports

## Current priority — December 20, 2026

The owner requested reports before Google Play preparation. Work through the four existing roadmap reports in order, starting with Category Spending. This does not approve the separate Budget Setup Assistant, Money Left or monthly allowance-history proposals. Keep existing accounting, data, family permissions and paid-access rules.

The unsubmitted Play candidate build `be72a52b-e102-401e-b7cc-4271fa520d4c` (version code 10) was canceled after this change in priority. It was not uploaded to Play. The phone-accepted direct-install release remains Android beta 9.

## Report 1: approved implementation

The owner approved this layout and all defaults: “Go ahead with the Category Spending report using this layout and defaults.” The shared report is implemented under **Reports → Category spending**. Release verification and publication evidence are recorded in the implementation PR; Android downloads are kept in [GitHub Releases](https://github.com/atashVibe/DailyBudgetApp/releases).

Add one **Reports** menu entry, opening **Category spending**. Reuse the existing shared screen, typography, white cards, pickers and teal palette. Preserve the Dashboard layout and working Back controls.

At the top, place the **Period** and **Member** filters together. Default to **This month** and **Entire family**. Support the six periods from the roadmap. Show the readable date range below the filters. Custom dates appear only when selected.

Show category rows sorted by spending, with name, amount and percentage on the same line and a thin bar immediately beneath. The highest category uses the existing teal; later rows use progressively lighter teal. Keep values legible independently of color. Long and right-to-left names wrap within their row without cutting off amounts. Use the same shared implementation on web, Android and iOS.

Illustrative data only:

```text
Category spending
[Period: This month ▾] [Member: Entire family ▾]
Dec 1 – Dec 20, 2026

Expenses before refunds                 $600.00

Grocery                       $450.00       75%
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Transport                     $150.00       25%
━━━━━━━━━

Refunds                               −$100.00
Net expenses                           $500.00
```

### Approved decisions

- **Layout:** use the Reports menu and compact screen above. Reuse the existing shared pickers and date fields. Keep the Dashboard and its Back behavior intact.
- **Refund presentation:** the entry form records refunds as their own transaction type, without a link to the original expense category. Category amounts/bars/percentages use expense entries; show refunds separately and calculate the net total with the existing expense-minus-refund rule. Income and cashback do not become category spending. Hide extra refund/net rows when no refunds exist. Do not allocate a refund to a guessed category or change stored records.
- **Period boundaries:** This month runs from its first day through today. Last month is the complete previous calendar month. Last 3/12 months include the current month through today plus the previous 2/11 calendar months. Custom dates are inclusive. All available history uses actual saved transaction dates, including any already-recorded future-dated entries; the current/rolling presets stop at today. Do not clamp recorded-history reports to the allowance tracking start date or invent earlier allowance history.

## Data and verification plan

Read entries, categories (including archived categories) and the family-member roster under the existing active-family permissions. The entire-family view includes older and unattributed financial records. Current member filters use saved transaction attribution; do not reconstruct deleted identities or expose internal IDs as names. Do not call initialization or profile-update helpers merely to view a report.

Retain stable category identity so identically named categories in different budget areas are not silently merged. Display the area only when needed to distinguish duplicate names. Preserve archived and missing-category transactions in the totals. Explicitly handle no entries, zero totals, unknown attribution, invalid dates, duplicate IDs, family switching, lost membership and load errors.

Verify the aggregation and period boundaries, including refunds, leap years, month/year transitions and cents rounding. Exercise the real shared report with synthetic data at phone/desktop widths, right-to-left names, filters, loading/retry, and Back dismissal/navigation. Reuse existing family access tests and financial regressions. No production test transactions are needed.

## Report sequence

2. **Business Tax Summary — implemented:** one area/year, recorded income and per-category/net expenses, print-ready PDF for CPA review. Uses the existing server-side PDF/export path and preserves the distinction between recorded income and a planned-income setting; the approved update is detailed below.
3. **IRS Audit / Receipt Package:** one area/year, matched transaction report and original receipt files through existing Firebase receipt access/export. The backend already recognizes optional legacy `merchant` values on entries/receipts, while the current entry form and `EntryData` do not collect that field. Reuse saved merchant data where present and identify unavailable values; do not invent vendors from notes or introduce a setting/schema without approval.
4. **CSV Export:** selected period, exactly Budget Area, Category, Date, Amount, Comment; preserve Unicode/right-to-left text and neutralize spreadsheet formula injection. Confirm signs for income/refunds before finalizing the export convention.

Category Spending and Business Tax Summary are implemented. Receipt Package and CSV Export remain separate next steps. Existing budget/allowance calculations, financial records, family permissions and paid-access rules are preserved.

## Approved update: area filter and Business Tax Summary

The owner requested an additional Category Spending budget-area dropdown, including **All budget areas**, then approved the Business Tax Summary layout and a backend-only PDF font helper. Category Spending defaults to All budget areas; its area selection intersects the existing period/member filters. Archived areas remain available and the All view retains older unassigned transactions.

The shared **Report** selector switches between Category spending and **Business Tax Summary**. The business report requires one budget area, defaults to the current tax year, and offers earlier years with recorded transactions. It includes every family member in that area and the full calendar year. Recorded income comes only from income transactions, never a planned-income setting. Expense categories use expense entries; cashback and refunds appear separately when present, with expenses before refunds and net expenses. It makes no deduction or tax-treatment decisions and says **Financial summary for CPA review—not a tax return.**

The authenticated `GET /reports/business-tax-summary` route on the existing `receiptsApi` returns a private, uncached PDF attachment. Authorization checks the signed-in account, active family, current membership and selected area, including rechecks around rendering. Its Firestore transaction is read-only: viewing/downloading creates no ledger, receipt-access, audit or storage records. The client also prevents a late export from being saved after switching account, family or report. No report paywall, schema/rules/index change or new storage location was introduced.

The preview and PDF share the pure `functions/src/business-tax-summary-core.mjs` calculation. The backend uses existing `pdf-lib` and `sharp`, the approved exact `@pdf-lib/fontkit@1.1.1`, and bundled Noto fonts with their OFL license/source notices. Latin text and amounts remain vector text; mixed RTL name labels use high-resolution Pango shaping with logical Unicode in PDF ActualText. Text extraction for those labels depends on the reader. Unsupported glyphs or overlong names stop the export instead of producing a clipped or incomplete document. The mobile dependency manifest is unchanged. Two compatible backend transitive websocket packages were also updated through the standard audit fix; the backend audit reports zero vulnerabilities.

The owner's subsequent PC-success/Android-failure report exposed a native-save compatibility gap: React Native Blob has no `arrayBuffer()` method. `services/saveFile.ts` now contains the one shared report/receipt saving implementation; `services/blobFileData.ts` prepares native Blob data through FileReader for a binary filesystem write. No new dependencies or server change are needed. Regression checks cover the missing native method, preservation of binary bytes, late account/selection changes, existing receipt dialog titles, browser downloads and safe stage-specific errors. `tests/native-pdf-app` and `tests/run-native-pdf.mjs` exercise real fetch/Blob, file writing and the Android share chooser using only a loopback synthetic PDF, without Firebase accounts or mocked SDKs. Release evidence is recorded in the fix PR.

Verification adds area/member/refund unit cases, six business-summary unit cases, three PDF-rendering tests, four emulator-backed API cases and two browser PDF cases to the existing report suite. PDFs were rendered and visually inspected with mixed Persian/Hebrew/Latin names, digits, wrapping and multiple pages. The Android fixture uses the real Reports selector, report components and Back handlers with synthetic data; actual authenticated PDF delivery is checked against demo Firebase services. Final CI, backend deployment, Pages publication and signed Android artifact evidence are recorded in the implementation PR/release. No automated check signs into a production family or stands for physical-phone acceptance.

## Implementation and verification

- `services/categorySpending.ts`: period boundaries, readable range labels and category aggregation using the existing expense/refund impact function. Invalid amounts/types stop the report rather than producing misleading totals; entries without valid dates are counted in a visible exclusion notice.
- `hooks/useCategorySpendingData.ts`: read-only subscriptions to the authenticated user's current family, membership, ledger, categories, areas and member roster. Current family and membership are validated before subscribing to report data. Family/account changes, revoked membership and read errors clear previous results; Retry restarts the subscriptions.
- `components/CategorySpendingReport.tsx` and `app/(drawer)/reports.tsx`: shared report, approved filters, shades, percentages, responsive/RTL names and refund/net rows. The only existing screen change is adding the Reports entry in the drawer layout.
- Twelve report unit cases cover the approved $600/$100/$500 example, local inclusive periods, leap years/year transitions, member/family boundaries, archived/unknown categories, duplicate IDs, unattributed records, refund-only/zero periods, invalid data, rounding and non-mutation.
- Four emulator-backed browser scenarios exercise a normal family member, all six filters, per-member figures, live edits/deletes, older history before tracking began, archived/duplicate/RTL categories, 320/360/430/1280px layouts, Back dismissal/Dashboard return, family switching and membership revocation. These are isolated demo accounts and records, not production data.
- Native report controls are exercised through the real shared component in the isolated Expo navigation fixture; the fixture does not initialize Firebase or sign into a production account. Final run/build/publication evidence belongs in the PR and release notes, not an inferred physical-phone result.

The first Category Spending checkpoint left backend services and dependencies unchanged. The approved Business Tax Summary update above extends only the existing API and backend PDF dependencies. Existing accounting/allowance functions, entry writes, Firebase configuration/rules, receipts, subscriptions and the mobile dependency manifest remain unchanged. Reports are available to every active family member under the existing family read permissions; no new paywall or elevated privileges were added.
