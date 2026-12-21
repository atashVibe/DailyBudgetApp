import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Text from "../app/components/common/AppText";
import AppPicker from "../app/components/common/AppPicker";
import PrimaryButton from "../app/components/common/PrimaryButton";
import { uiTokens as t } from "../app/components/common/dashboardStyles";
import {
  calculateBusinessTaxSummary,
  validReportDate,
} from "../functions/src/business-tax-summary-core.mjs";
import type { SpendingData } from "../services/categorySpending";
import { useReportDate } from "../hooks/useReportDate";

const money = (value: number) =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD" });
type Props = {
  data?: SpendingData;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  now?: Date;
  onDownload: (
    areaId: string,
    year: number,
    isCurrent: () => boolean,
  ) => Promise<void>;
};
export default function BusinessTaxSummaryReport({
  data,
  loading,
  error,
  onRetry,
  onDownload,
  now: fixedNow,
}: Props) {
  const now = useReportDate(fixedNow);
  const [area, setArea] = useState(""),
    [year, setYear] = useState(String(now.getFullYear())),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const working = useRef(false),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const areas = useMemo(
    () => [...(data?.areas || [])].sort((a, b) => a.name.localeCompare(b.name)),
    [data?.areas],
  );
  const areaId = areas.some((a) => a.id === area) ? area : "";
  const years = useMemo(() => {
    const result = new Set([now.getFullYear()]);
    data?.entries.forEach((e) => {
      if (
        e.familyId === data.familyId &&
        e.budgetAreaId === areaId &&
        validReportDate(e.date)
      ) {
        const value = Number(e.date.slice(0, 4));
        if (value <= now.getFullYear()) result.add(value);
      }
    });
    return [...result].sort((a, b) => b - a);
  }, [data, areaId, now]);
  const selectedYear = years.includes(Number(year))
    ? Number(year)
    : now.getFullYear();
  const latest = useRef({
    familyId: data?.familyId,
    areaId,
    year: selectedYear,
  });
  latest.current = { familyId: data?.familyId, areaId, year: selectedYear };
  const calculated = useMemo(() => {
    if (!data || !areaId) return null;
    try {
      return {
        summary: calculateBusinessTaxSummary(data, areaId, selectedYear),
      };
    } catch (failure) {
      return { error: (failure as Error).message };
    }
  }, [data, areaId, selectedYear]);
  const summary =
    calculated && "summary" in calculated ? calculated.summary : null;
  const row = (label: string, value: number, testID?: string) => (
    <View key={label} testID={testID} style={s.row}>
      <Text style={s.label}>{label}</Text>
      <Text style={s.amount}>{money(value)}</Text>
    </View>
  );
  return (
    <View testID="business-tax-summary-report" style={s.card}>
      <Text accessibilityRole="header" style={s.heading}>
        Business Tax Summary
      </Text>
      <View style={s.filters}>
        <View style={s.filter}>
          <AppPicker
            floatingLabel="Budget area"
            accessibilityLabel="Business report budget area"
            wrapLabel
            selectedValue={areaId}
            disabled={loading || !data || busy}
            options={[
              { value: "", label: "Choose budget area" },
              ...areas.map((a) => ({
                value: a.id,
                label: `${a.name}${a.isArchived ? " (Archived)" : ""}`,
              })),
            ]}
            onValueChange={(value) => {
              setArea(value);
              setMessage("");
            }}
          />
        </View>
        <View style={s.filter}>
          <AppPicker
            floatingLabel="Tax year"
            accessibilityLabel="Business report tax year"
            wrapLabel
            selectedValue={String(selectedYear)}
            disabled={loading || !data || busy}
            options={years.map((value) => ({
              value: String(value),
              label: String(value),
            }))}
            onValueChange={(value) => {
              setYear(value);
              setMessage("");
            }}
          />
        </View>
      </View>
      {loading ? (
        <Text style={s.helper} accessibilityLiveRegion="polite">
          Loading business summary…
        </Text>
      ) : error ? (
        <>
          <Text accessibilityRole="alert" style={s.error}>
            {error}
          </Text>
          {onRetry && (
            <PrimaryButton
              title="Retry report"
              variant="outline"
              onPress={onRetry}
            />
          )}
        </>
      ) : calculated && "error" in calculated ? (
        <Text accessibilityRole="alert" style={s.error}>
          {calculated.error}
        </Text>
      ) : summary ? (
        <>
          <Text style={s.helper}>
            Jan 1 – Dec 31, {selectedYear} · Recorded transactions
          </Text>
          {row(
            "Recorded income",
            summary.recordedIncome,
            "business-recorded-income",
          )}
          {summary.cashback !== 0 &&
            row("Cashback", summary.cashback, "business-cashback")}
          <Text style={s.section}>Expense categories</Text>
          {summary.categories.length ? (
            summary.categories.map((category) => (
              <View
                key={category.key}
                testID="business-expense-category"
                style={s.row}
              >
                <View style={s.label}>
                  <Text {...{ dir: "auto" }} style={s.name}>
                    {category.name}
                  </Text>
                  {category.qualifier ? (
                    <Text style={s.helper}>{category.qualifier}</Text>
                  ) : null}
                </View>
                <Text style={s.amount}>{money(category.amount)}</Text>
              </View>
            ))
          ) : (
            <Text style={s.helper}>
              No expense entries recorded for this area and year.
            </Text>
          )}
          <View style={s.totals}>
            {row(
              summary.refunds ? "Expenses before refunds" : "Total expenses",
              summary.grossExpenses,
              "business-gross-expenses",
            )}
            {summary.refunds !== 0 && (
              <>
                {row("Refunds", -summary.refunds, "business-refunds")}
                {row(
                  "Net expenses",
                  summary.netExpenses,
                  "business-net-expenses",
                )}
              </>
            )}
          </View>
          {summary.undatedEntries > 0 && (
            <Text accessibilityRole="alert" style={s.helper}>
              {summary.undatedEntries} entries without valid dates are excluded.
              Review your entries before using this summary.
            </Text>
          )}
        </>
      ) : data ? (
        <Text style={s.helper}>
          Choose one budget area to view its yearly summary.
        </Text>
      ) : null}
      <Text style={s.helper}>
        Financial summary for CPA review—not a tax return.
      </Text>
      {message ? (
        <Text accessibilityLiveRegion="polite" style={s.helper}>
          {message}
        </Text>
      ) : null}
      <PrimaryButton
        title="Download PDF"
        loading={busy}
        disabled={!summary || busy || loading || Boolean(error)}
        onPress={async () => {
          if (working.current || !summary || !data) return;
          working.current = true;
          setBusy(true);
          setMessage("");
          const selected = {
            familyId: data.familyId,
            areaId,
            year: selectedYear,
          };
          const isCurrent = () =>
            mounted.current &&
            latest.current.familyId === selected.familyId &&
            latest.current.areaId === selected.areaId &&
            latest.current.year === selected.year;
          try {
            await onDownload(areaId, selectedYear, isCurrent);
            if (isCurrent()) setMessage("PDF prepared.");
          } catch {
            if (isCurrent())
              setMessage(
                "Could not download the PDF. Check your connection and family access, then retry.",
              );
          } finally {
            working.current = false;
            if (mounted.current) setBusy(false);
          }
        }}
      />
    </View>
  );
}
const s = StyleSheet.create({
  card: {
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.border,
    borderRadius: t.radius,
    padding: 16,
    gap: 14,
  },
  heading: { fontSize: 22, fontWeight: "600", color: t.text },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  filter: { flex: 1, minWidth: 120 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  label: { flex: 1, minWidth: 0, color: t.text },
  name: { fontSize: 15, color: t.text },
  amount: {
    fontSize: 16,
    color: t.text,
    fontVariant: ["tabular-nums"],
    flexShrink: 0,
  },
  helper: { fontSize: 13, lineHeight: 19, color: t.muted },
  section: { fontSize: 16, fontWeight: "600", color: t.text, marginTop: 8 },
  totals: { borderTopWidth: 1, borderColor: t.border, paddingTop: 12, gap: 12 },
  error: { fontSize: 14, color: t.dangerText },
});
