import AppScreen from "../components/common/AppScreen";
import ReportsView from "../../components/ReportsView";
import { useCategorySpendingData } from "../../hooks/useCategorySpendingData";
import { downloadBusinessTaxSummary } from "../../services/businessTaxSummary";

export default function ReportsScreen() {
  const report = useCategorySpendingData();
  return (
    <AppScreen style={{ padding: 12 }} resetScrollOnFocus>
      <ReportsView
        data={report.data}
        loading={report.status === "loading"}
        error={report.error}
        onRetry={report.retry}
        onDownload={async (areaId, year, isCurrent) => {
          const familyId = report.data?.familyId;
          if (!familyId) throw new Error("Choose your family.");
          await downloadBusinessTaxSummary(familyId, areaId, year, isCurrent);
        }}
      />
    </AppScreen>
  );
}
