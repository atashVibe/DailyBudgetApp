# Family Budget reports

## Current priority — December 20, 2026

The owner requested reports before Google Play preparation. Work through the four existing roadmap reports in order, starting with Category Spending. This does not approve the separate Budget Setup Assistant, Money Left or monthly allowance-history proposals. Keep existing accounting, data, family permissions and paid-access rules.

The unsubmitted Play candidate build `be72a52b-e102-401e-b7cc-4271fa520d4c` (version code 10) was canceled after this change in priority. It was not uploaded to Play. The phone-accepted direct-install release remains Android beta 9.

## Report 1: proposed interface, awaiting layout approval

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

### Decisions needed before implementation

- **Layout:** approve the proposed Reports menu and compact screen above before changing the interface, as previously requested by the owner.
- **Refund presentation:** the entry form records refunds as their own transaction type, without a link to the original expense category. Proposed: category amounts/bars/percentages use expense entries; show refunds separately and calculate the net total with the existing expense-minus-refund rule. Income and cashback do not become category spending. Hide extra refund/net rows when no refunds exist. Do not allocate a refund to a guessed category or change stored records.
- **Period boundaries:** proposed: This month runs from its first day through today. Last month is the complete previous calendar month. Last 3/12 months include the current month through today plus the previous 2/11 calendar months. Custom dates are inclusive. All available history uses actual saved transaction dates. Do not clamp recorded-history reports to the allowance tracking start date or invent earlier allowance history.

## Data and verification plan

Read entries, categories (including archived categories) and the family-member roster under the existing active-family permissions. The entire-family view includes older and unattributed financial records. Current member filters use saved transaction attribution; do not reconstruct deleted identities or expose internal IDs as names. Do not call initialization or profile-update helpers merely to view a report.

Retain stable category identity so identically named categories in different budget areas are not silently merged. Display the area only when needed to distinguish duplicate names. Preserve archived and missing-category transactions in the totals. Explicitly handle no entries, zero totals, unknown attribution, invalid dates, duplicate IDs, family switching, lost membership and load errors.

Verify the aggregation and period boundaries, including refunds, leap years, month/year transitions and cents rounding. Exercise the real shared report with synthetic data at phone/desktop widths, right-to-left names, filters, loading/retry, and Back dismissal/navigation. Reuse existing family access tests and financial regressions. No production test transactions are needed.

## Remaining report sequence

2. **Business Tax Summary:** one area/year, recorded income and per-category/net expenses, print-ready PDF for CPA review. Inspect the existing server-side PDF library/export path first; preserve the distinction between recorded income and a planned-income setting.
3. **IRS Audit / Receipt Package:** one area/year, matched transaction report and original receipt files through existing Firebase receipt access/export. The backend already recognizes optional legacy `merchant` values on entries/receipts, while the current entry form and `EntryData` do not collect that field. Reuse saved merchant data where present and identify unavailable values; do not invent vendors from notes or introduce a setting/schema without approval.
4. **CSV Export:** selected period, exactly Budget Area, Category, Date, Amount, Comment; preserve Unicode/right-to-left text and neutralize spreadsheet formula injection. Confirm signs for income/refunds before finalizing the export convention.

Reports are not yet implemented or deployed. No entitlement changes, payment activation, Firebase schema/configuration changes or new dependencies are approved by this plan.
