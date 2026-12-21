import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useReportDate } from "../hooks/useReportDate";
import Text from "../app/components/common/AppText";
import AppPicker from "../app/components/common/AppPicker";
import AppDateField from "../app/components/common/AppDateField";
import FormLabel from "../app/components/common/FormLabel";
import PrimaryButton from "../app/components/common/PrimaryButton";
import { uiTokens as t } from "../app/components/common/dashboardStyles";
import { localDate } from "../services/budgetPeriods";
import {
  calculateCategorySpending,
  spendingPeriods,
  spendingRange,
  spendingRangeLabel,
  type SpendingData,
  type SpendingPeriod,
} from "../services/categorySpending";

const money = (amount: number) =>
  amount.toLocaleString("en-US", { style: "currency", currency: "USD" });
type Props = {
  data?: SpendingData;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  now?: Date;
};

export default function CategorySpendingReport({
  data,
  loading,
  error,
  onRetry,
  now: fixedNow,
}: Props) {
  const now = useReportDate(fixedNow);
  const [period, setPeriod] = useState<SpendingPeriod>("month");
  const [member, setMember] = useState("");
  const [area, setArea] = useState("");
  const [custom, setCustom] = useState({
    start: localDate(new Date(now.getFullYear(), now.getMonth(), 1)),
    end: localDate(now),
  });
  const members = useMemo(() => {
    const unique = new Map(
      data?.members.filter((m) => m.userId).map((m) => [m.userId, m]),
    );
    return [...unique.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [data?.members]);
  const memberId = members.some((m) => m.userId === member) ? member : "";
  const areas = useMemo(
    () => [...(data?.areas || [])].sort((a, b) => a.name.localeCompare(b.name)),
    [data?.areas],
  );
  const areaId = areas.some((a) => a.id === area) ? area : "";
  const calculated = useMemo(() => {
    if (!data) return null;
    try {
      const range = spendingRange(
        period,
        now,
        data.entries,
        data.familyId,
        custom,
      );
      return {
        label: spendingRangeLabel(range),
        result: calculateCategorySpending(data, range, memberId, areaId),
      };
    } catch (failure) {
      return { error: (failure as Error).message };
    }
  }, [data, period, now, custom, memberId, areaId]);
  const result =
    calculated && "result" in calculated ? calculated.result : null;
  return (
    <View testID="category-spending-report" style={s.card}>
      <Text accessibilityRole="header" style={s.heading}>
        Category spending
      </Text>
      <View style={s.filters}>
        <View style={s.filter}>
          <AppPicker
            floatingLabel="Period"
            accessibilityLabel="Report period"
            wrapLabel
            selectedValue={period}
            options={[...spendingPeriods]}
            disabled={loading || !data}
            onValueChange={(value) => setPeriod(value as SpendingPeriod)}
          />
        </View>
        <View style={s.filter}>
          <AppPicker
            floatingLabel="Member"
            accessibilityLabel="Report member"
            wrapLabel
            selectedValue={memberId}
            options={[
              { value: "", label: "Entire family" },
              ...members.map((m) => ({ value: m.userId, label: m.name })),
            ]}
            disabled={loading || !data}
            onValueChange={setMember}
          />
        </View>
      </View>
      <AppPicker
        floatingLabel="Budget area"
        accessibilityLabel="Report budget area"
        wrapLabel
        selectedValue={areaId}
        options={[
          { value: "", label: "All budget areas" },
          ...areas.map((a) => ({
            value: a.id,
            label: `${a.name}${a.isArchived ? " (Archived)" : ""}`,
          })),
        ]}
        disabled={loading || !data}
        onValueChange={setArea}
      />
      {period === "custom" && (
        <View style={s.filters}>
          <View style={s.filter}>
            <FormLabel>From</FormLabel>
            <AppDateField
              label="Report start date"
              value={custom.start}
              onChange={(start) => setCustom((old) => ({ ...old, start }))}
            />
          </View>
          <View style={s.filter}>
            <FormLabel>To</FormLabel>
            <AppDateField
              label="Report end date"
              value={custom.end}
              onChange={(end) => setCustom((old) => ({ ...old, end }))}
            />
          </View>
        </View>
      )}
      {loading ? (
        <Text accessibilityLiveRegion="polite" style={s.helper}>
          Loading category spending…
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
      ) : result ? (
        <>
          <Text style={s.helper}>{calculated?.label}</Text>
          <View testID="category-spending-total" style={s.total}>
            <Text style={[s.totalLabel, { flex: 1 }]}>
              {result.refunds ? "Expenses before refunds" : "Total expenses"}
            </Text>
            <Text style={s.totalAmount}>{money(result.grossExpenses)}</Text>
          </View>
          {result.undatedEntries > 0 && (
            <Text accessibilityRole="alert" style={s.helper}>
              {result.undatedEntries}{" "}
              {result.undatedEntries === 1 ? "entry has" : "entries have"} no
              valid date and {result.undatedEntries === 1 ? "is" : "are"}{" "}
              excluded. Review your entries.
            </Text>
          )}
          {result.rows.length ? (
            <View testID="category-spending-rows" style={{ gap: 16 }}>
              {result.rows.map((row) => (
                <View
                  key={row.key}
                  testID="category-spending-row"
                  style={{ gap: 6 }}
                >
                  <View style={s.row}>
                    <View style={s.name}>
                      <Text {...{ dir: "auto" }} style={s.category}>
                        {row.name}
                      </Text>
                      {row.qualifier ? (
                        <Text {...{ dir: "auto" }} style={s.helper}>
                          {row.qualifier}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={s.amount}>{money(row.amount)}</Text>
                    <Text style={s.percent}>
                      {row.percent.toLocaleString("en-US", {
                        maximumFractionDigits: 1,
                      })}
                      %
                    </Text>
                  </View>
                  <View
                    accessibilityRole="progressbar"
                    accessibilityLabel={`${row.name} share of expenses before refunds`}
                    accessibilityValue={{ min: 0, max: 100, now: row.percent }}
                    style={s.track}
                  >
                    <View
                      style={{
                        height: 6,
                        width: `${Math.min(100, row.percent)}%`,
                        borderRadius: 3,
                        backgroundColor: row.color,
                      }}
                    />
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <Text style={s.helper}>No expenses match these filters.</Text>
          )}
          {result.refunds !== 0 && (
            <View style={s.refunds}>
              <Text style={s.helper}>
                Category percentages use expenses before refunds.
              </Text>
              <View style={s.row}>
                <Text style={s.name}>Refunds</Text>
                <Text style={s.amount}>−{money(result.refunds)}</Text>
              </View>
              <View testID="category-spending-net" style={s.row}>
                <Text style={[s.name, s.totalLabel]}>Net expenses</Text>
                <Text style={[s.amount, s.totalLabel]}>
                  {money(result.netExpenses)}
                </Text>
              </View>
            </View>
          )}
        </>
      ) : null}
    </View>
  );
}
const s = StyleSheet.create({
  card: {
    backgroundColor: t.card,
    borderColor: t.border,
    borderWidth: 1,
    borderRadius: t.radius,
    padding: 16,
    gap: 16,
  },
  heading: { fontSize: 22, fontWeight: "600", color: t.text },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  filter: { flex: 1, minWidth: 120 },
  helper: { fontSize: 13, color: t.muted, lineHeight: 19 },
  total: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
  },
  totalLabel: { fontWeight: "600", color: t.text },
  totalAmount: {
    fontSize: 26,
    fontWeight: "600",
    color: t.text,
    fontVariant: ["tabular-nums"],
  },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { flex: 1, minWidth: 0, color: t.text },
  category: { fontSize: 15, color: t.text },
  amount: {
    fontSize: 15,
    color: t.text,
    fontVariant: ["tabular-nums"],
    flexShrink: 0,
  },
  percent: {
    fontSize: 13,
    width: 46,
    textAlign: "right",
    color: t.muted,
    fontVariant: ["tabular-nums"],
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: t.page,
    overflow: "hidden",
  },
  refunds: {
    borderTopWidth: 1,
    borderColor: t.border,
    paddingTop: 12,
    gap: 10,
  },
  error: { color: t.dangerText, fontSize: 14 },
});
