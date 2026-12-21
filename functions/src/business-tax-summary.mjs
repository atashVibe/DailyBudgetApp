import { ReceiptError, identifier } from "./policy.mjs";
import { calculateBusinessTaxSummary } from "./business-tax-summary-core.mjs";
import { renderBusinessTaxPdf } from "./business-tax-summary-pdf.mjs";

export function createBusinessReportService({
  db,
  auth,
  render = renderBusinessTaxPdf,
  clock = Date.now,
}) {
  async function authorize(uid, familyId, areaId, get = (ref) => ref.get()) {
    const [profile, family, member, area] = await Promise.all([
      get(db.doc(`users/${uid}`)),
      get(db.doc(`families/${familyId}`)),
      get(db.doc(`familyMembers/${familyId}_${uid}`)),
      get(db.doc(`budgetAreas/${areaId}`)),
    ]);
    if (profile.data()?.activeFamilyId !== familyId)
      throw new ReceiptError(
        409,
        "Your family changed. Reopen the report before downloading.",
        "report-family-changed",
      );
    if (
      family.data()?.status !== "active" ||
      member.data()?.status !== "active" ||
      member.data()?.familyId !== familyId ||
      member.data()?.userId !== uid
    )
      throw new ReceiptError(
        403,
        "You are not a current member of this family.",
        "report-access-denied",
      );
    if (!area.exists || area.data().familyId !== familyId)
      throw new ReceiptError(
        403,
        "Choose a budget area from your current family.",
        "report-area-denied",
      );
    return {
      familyName: String(family.data().name || "Family"),
      area: {
        id: areaId,
        name: String(area.data().name || "Unnamed budget area"),
      },
    };
  }
  return {
    async pdf(uid, input = {}) {
      identifier(uid);
      const familyId = identifier(input.familyId),
        areaId = identifier(input.areaId);
      if (
        typeof input.year !== "string" ||
        !/^\d{4}$/.test(input.year) ||
        Number(input.year) < 1
      )
        throw new ReceiptError(
          400,
          "Choose a valid tax year.",
          "report-year-invalid",
        );
      const account = await auth.getUser(uid);
      if (account.disabled)
        throw new ReceiptError(
          403,
          "Sign in with an active account.",
          "report-access-denied",
        );
      const selected = await db.runTransaction(
        async (tx) => {
          const context = await authorize(uid, familyId, areaId, (ref) =>
            tx.get(ref),
          );
          const [entries, categories] = await Promise.all([
            tx.get(
              db
                .collection("entries")
                .where("familyId", "==", familyId)
                .select(
                  "familyId",
                  "budgetAreaId",
                  "categoryId",
                  "category",
                  "date",
                  "amount",
                  "type",
                ),
            ),
            tx.get(
              db
                .collection("categories")
                .where("familyId", "==", familyId)
                .select("name", "budgetAreaId", "isArchived"),
            ),
          ]);
          const data = {
            familyId,
            areas: [context.area],
            entries: entries.docs.map((item) => ({
              ...item.data(),
              id: item.id,
              type: String(item.data().type || "expense").toLowerCase(),
            })),
            categories: categories.docs.map((item) => ({
              ...item.data(),
              id: item.id,
            })),
          };
          let summary;
          try {
            summary = calculateBusinessTaxSummary(
              data,
              areaId,
              Number(input.year),
            );
          } catch (error) {
            throw new ReceiptError(422, error.message, "report-data-invalid");
          }
          return {
            ...summary,
            familyName: context.familyName,
            generatedAt: new Date(clock()).toISOString(),
          };
        },
        { readOnly: true },
      );
      await authorize(uid, familyId, areaId);
      const bytes = await render(selected);
      // No locks, audit writes, receipt entitlement updates or stored PDF copies.
      await authorize(uid, familyId, areaId);
      return {
        bytes,
        filename: `family-budget-business-summary-${selected.year}.pdf`,
      };
    },
  };
}
