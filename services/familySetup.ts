import {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import { DEFAULT_BUDGET_AREAS } from "../constants/defaultFinanceData";
import { auth, db } from "./auth";
import { QUICK_START_VERSION } from "./quickStart";
import { seedFinanceData } from "./seedFinanceData";

export type IncomeSource = { name: string; monthlyAmount: number };
export type FamilySetupPlan = {
  dailyBudget: number;
  incomeSources: IncomeSource[];
  businessName: string | null;
};

export function moneyAmount(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) return null;
  const amount = Number(trimmed);
  return Number.isFinite(amount) && amount > 0 && amount <= 999999999
    ? Math.round(amount * 100) / 100
    : null;
}

export async function saveFamilySetup(familyId: string, plan: FamilySetupPlan) {
  const userId = auth.currentUser?.uid;
  if (!userId) throw new Error("Sign in to set up your family.");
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
        moneyAmount(String(source.monthlyAmount)) === null,
    )
  )
    throw new Error(
      "Enter a name and a positive monthly amount for each income source.",
    );
  const businessName = plan.businessName?.trim() || null;
  if (businessName && businessName.length > 80)
    throw new Error("Keep the business name to 80 characters or fewer.");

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
    const dailyRef = dailyAreaId ? doc(db, "budgetAreas", dailyAreaId) : null;
    if (dailyRef && !family.data().setup?.dailyAreaSeeded)
      seedFinanceData(familyId, userId, dailyRef, tx);

    if (businessName) {
      if (area?.exists())
        tx.update(areaRef, { name: businessName, isArchived: false });
      else {
        tx.set(areaRef, {
          name: businessName,
          familyId,
          isDefault: false,
          isArchived: false,
          createdBy: userId,
          createdAt: serverTimestamp(),
        });
        for (const category of DEFAULT_BUDGET_AREAS[1].categories) {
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
      setup: {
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

export async function deferFamilySetup(familyId: string) {
  const userId = auth.currentUser?.uid;
  if (!userId) throw new Error("Sign in to continue.");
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
    if (dailyAreaId && !family.data().setup?.dailyAreaSeeded) {
      const dailyRef = doc(db, "budgetAreas", dailyAreaId);
      seedFinanceData(familyId, userId, dailyRef, tx);
    }
    tx.update(ref, {
      "setup.deferred": true,
      ...(dailyAreaId ? { "setup.dailyAreaSeeded": true } : {}),
    });
  });
}
