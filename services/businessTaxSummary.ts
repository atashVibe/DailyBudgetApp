import { auth } from "./auth";
import { receiptRequest, saveGeneratedFile } from "./receipts";
export {
  calculateBusinessTaxSummary,
  validReportDate,
} from "../functions/src/business-tax-summary-core.mjs";
export type { BusinessTaxSummary } from "../functions/src/business-tax-summary-core.mjs";

export async function downloadBusinessTaxSummary(
  familyId: string,
  areaId: string,
  year: number,
  isCurrent: () => boolean,
) {
  const uid = auth.currentUser?.uid;
  const canSave = () =>
    Boolean(uid && auth.currentUser?.uid === uid && isCurrent());
  if (!canSave())
    throw new Error("Reopen your current family report before downloading.");
  const parameters = new URLSearchParams({
    familyId,
    areaId,
    year: String(year).padStart(4, "0"),
  });
  const response = await receiptRequest(
    `/reports/business-tax-summary?${parameters}`,
    {},
    uid,
  );
  const bytes = await response.blob();
  if (!canSave())
    throw new Error("The account or report changed during download.");
  await saveGeneratedFile(
    bytes,
    `family-budget-business-summary-${year}.pdf`,
    "application/pdf",
    false,
    undefined,
    "Save business tax summary",
    canSave,
  );
}
