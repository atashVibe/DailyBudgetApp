import { useState } from "react";
import { View } from "react-native";
import AppPicker from "../app/components/common/AppPicker";
import CategorySpendingReport from "./CategorySpendingReport";
import BusinessTaxSummaryReport from "./BusinessTaxSummaryReport";
import type { SpendingData } from "../services/categorySpending";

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
export default function ReportsView({
  data,
  loading,
  error,
  onRetry,
  now,
  onDownload,
}: Props) {
  const [kind, setKind] = useState("category");
  return (
    <>
      <View style={{ marginBottom: 10 }}>
        <AppPicker
          floatingLabel="Report"
          accessibilityLabel="Choose report"
          wrapLabel
          selectedValue={kind}
          onValueChange={setKind}
          options={[
            { value: "category", label: "Category spending" },
            { value: "business", label: "Business Tax Summary" },
          ]}
        />
      </View>
      {kind === "category" ? (
        <CategorySpendingReport
          key={data?.familyId || String(loading)}
          data={data}
          loading={loading}
          error={error}
          onRetry={onRetry}
          now={now}
        />
      ) : (
        <BusinessTaxSummaryReport
          key={data?.familyId || String(loading)}
          data={data}
          loading={loading}
          error={error}
          onRetry={onRetry}
          now={now}
          onDownload={onDownload}
        />
      )}
    </>
  );
}
