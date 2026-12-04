import {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import { BUSINESS_STARTER_CATEGORIES } from "../constants/defaultFinanceData";
import { auth, db } from "./auth";
import { QUICK_START_VERSION } from "./quickStart";
import { ensureDailyExpensesArea } from "./budgetAreas";
import { moneyAmount, type IncomeSource } from "./incomePlan";
import { localDate, validBudgetDate } from "./budgetPeriods";
export { moneyAmount } from "./incomePlan";
export type { IncomeSource } from "./incomePlan";

export type FamilySetupPlan = {
  dailyBudget: number;
  incomeSources: IncomeSource[];
  businessName: string | null;
  trackingStartDate?: string;
  expectedTrackingStartDate?: string | null;
};

export async function saveFamilySetup(familyId: string, plan: FamilySetupPlan) {
  const userId = auth.currentUser?.uid;
  if (!userId) throw new Error("Sign in to set up your family.");
  if (
    plan.trackingStartDate !== undefined &&
    (!validBudgetDate(plan.trackingStartDate) ||
      plan.trackingStartDate > localDate())
  )
    throw new Error(
      "Choose a valid budget tracking start date, today or earlier.",
    );
  if (moneyAmount(String(plan.dailyBudget)) === null)
    throw new Error(
      "Enter a daily budget greater than zero, with up to two decimal places.",
    );
  if (
    plan.incomeSources.length > 20 ||
    plan.incomeSources.some(
      (source) =>
        !source.name.trim() ||
        source.name.trim().length > 80 ||
        moneyAmount(String(source.monthlyAmount), true) === null,
    )
  )
    throw new Error(
      "Enter a name and a monthly amount of zero or more for each income source.",
    );
  const businessName = plan.businessName?.trim() || null;
  if (businessName && businessName.length > 80)
    throw new Error("Keep the business name to 80 characters or fewer.");

  await ensureDailyExpensesArea(familyId);

  const familyRef = doc(db, "families", familyId);
  const newAreaRef = doc(collection(db, "budgetAreas"));
  await runTransaction(db, async (tx) => {
    const [family, member, profile] = await Promise.all([
      tx.get(familyRef),
      tx.get(doc(db, "familyMembers", `${familyId}_${userId}`)),
      tx.get(doc(db, "users", userId)),
    ]);
    if (
      auth.currentUser?.uid !== userId ||
      !family.exists() ||
      family.data().status !== "active" ||
      member.data()?.role !== "admin" ||
      member.data()?.status !== "active" ||
      profile.data()?.activeFamilyId !== familyId
    )
      throw new Error("Only a current family admin can save this setup.");

    // Resolve the previous area on retries so a lost acknowledgement or two
    // simultaneous admin saves cannot create duplicate businesses/categories.
    const previousAreaId = family.data().setup?.businessAreaId as
      | string
      | undefined;
    const areaRef = previousAreaId
      ? doc(db, "budgetAreas", previousAreaId)
      : newAreaRef;
    const area = businessName && previousAreaId ? await tx.get(areaRef) : null;
    if (area?.exists() && area.data().familyId !== familyId)
      throw new Error("This budget area does not belong to your family.");
    const dailyAreaId = family.data().setup?.dailyAreaId as string | undefined;
    if (plan.trackingStartDate !== undefined) {
      const stored = family.data().budgetTrackingStartDate;
      const current = validBudgetDate(stored) ? stored : null;
      if (
        current !== (plan.expectedTrackingStartDate ?? null) &&
        current !== plan.trackingStartDate
      )
        throw Object.assign(
          new Error("The start date changed. Reload setup before saving."),
          { code: "app/tracking-start-changed" },
        );
    }

    if (businessName) {
      if (area?.exists()) tx.update(areaRef, { name: businessName });
      else {
        tx.set(areaRef, {
          name: businessName,
          familyId,
          isDefault: false,
          isArchived: false,
          createdBy: userId,
          createdAt: serverTimestamp(),
        });
        for (const category of BUSINESS_STARTER_CATEGORIES) {
          tx.set(doc(collection(db, "categories")), {
            ...category,
            familyId,
            budgetAreaId: areaRef.id,
            isArchived: false,
            createdBy: userId,
            createdAt: serverTimestamp(),
          });
        }
      }
    }
    tx.update(familyRef, {
      dailyBudget: plan.dailyBudget,
      ...(plan.trackingStartDate !== undefined
        ? { budgetTrackingStartDate: plan.trackingStartDate }
        : {}),
      setup: {
        ...family.data().setup,
        version: 1,
        incomeSources: plan.incomeSources.map((source) => ({
          name: source.name.trim(),
          monthlyAmount: source.monthlyAmount,
        })),
        useBusiness: Boolean(businessName),
        businessAreaId: businessName ? areaRef.id : previousAreaId || null,
        ...(dailyAreaId ? { dailyAreaId, dailyAreaSeeded: true } : {}),
        updatedAt: serverTimestamp(),
      },
    });
    tx.update(doc(db, "users", userId), {
      quickStartVersion: QUICK_START_VERSION,
    });
  });
}

export async function saveBudgetTrackingStart(
  familyId: string,
  value: string,
  expected: string | null,
) {
  if (!validBudgetDate(value) || value > localDate())
    throw new Error("Choose a valid date, today or earlier.");
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Sign in to confirm the budget start.");
  await runTransaction(db, async (tx) => {
    const ref = doc(db, "families", familyId);
    const [family, member, profile] = await Promise.all([
      tx.get(ref),
      tx.get(doc(db, "familyMembers", `${familyId}_${uid}`)),
      tx.get(doc(db, "users", uid)),
    ]);
    if (
      auth.currentUser?.uid !== uid ||
      family.data()?.status !== "active" ||
      member.data()?.status !== "active" ||
      member.data()?.role !== "admin" ||
      profile.data()?.activeFamilyId !== familyId
    )
      throw new Error(
        "Only a current family admin can change the tracking start date.",
      );
    const current = family.data()?.budgetTrackingStartDate;
    if (
      (validBudgetDate(current) ? current : null) !== expected &&
      current !== value
    )
      throw Object.assign(
        new Error(
          "The start date changed. Cancel and review it before saving again.",
        ),
        { code: "app/tracking-start-changed" },
      );
    tx.update(ref, { budgetTrackingStartDate: value });
  });
}

export async function deferFamilySetup(familyId: string) {
  const userId = auth.currentUser?.uid;
  if (!userId) throw new Error("Sign in to continue.");
  await ensureDailyExpensesArea(familyId);
  await runTransaction(db, async (tx) => {
    const ref = doc(db, "families", familyId);
    const [family, member, profile] = await Promise.all([
      tx.get(ref),
      tx.get(doc(db, "familyMembers", `${familyId}_${userId}`)),
      tx.get(doc(db, "users", userId)),
    ]);
    if (
      auth.currentUser?.uid !== userId ||
      !family.exists() ||
      family.data().status !== "active" ||
      member.data()?.role !== "admin" ||
      member.data()?.status !== "active" ||
      profile.data()?.activeFamilyId !== familyId
    )
      throw new Error("Only a current family admin can change setup.");
    const dailyAreaId = family.data().setup?.dailyAreaId as string | undefined;
    tx.update(ref, {
      "setup.deferred": true,
      ...(dailyAreaId ? { "setup.dailyAreaSeeded": true } : {}),
    });
  });
}
