import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";

import { auth, db } from "./auth";
import {
  DAILY_EXPENSES_NAME,
  resolveDailyExpensesAreaId,
} from "./budgetAreaIdentity";
import { seedFinanceData } from "./seedFinanceData";

export type BudgetArea = {
  id: string;
  name: string;
  familyId: string;
  isDefault: boolean;
  isArchived: boolean;
  isDailyExpenses?: boolean;
};

export const getBudgetAreas = async (
  familyId: string,
  includeArchived = false,
): Promise<BudgetArea[]> => {
  const q = query(
    collection(db, "budgetAreas"),
    where("familyId", "==", familyId),
    ...(includeArchived ? [] : [where("isArchived", "==", false)]),
  );

  const snapshot = await getDocs(q);

  const areas = snapshot.docs
    .map((docItem) => {
      const data = docItem.data();

      return {
        id: docItem.id,
        name: data.name,
        familyId: data.familyId,
        isDefault: data.isDefault,
        isArchived: data.isArchived,
        isDailyExpenses: data.isDailyExpenses === true,
      };
    })
    .sort((a, b) => {
      if (a.isDefault && !b.isDefault) return -1;
      if (!a.isDefault && b.isDefault) return 1;

      return a.name.localeCompare(b.name);
    });
  // Members see the canonical daily area even before an admin persists the
  // legacy-name adoption. No member write or permission change is needed.
  const dailyId = resolveDailyExpensesAreaId(areas);
  return areas.map((area) =>
    area.id === dailyId
      ? { ...area, name: DAILY_EXPENSES_NAME, isDailyExpenses: true }
      : area,
  );
};

// Adopt the original daily area without moving entries or categories. Persisting
// its ID separates budget identity from the user's preferred entry-form default.
// Only current admins write; members can resolve legacy IDs without new privileges.
export async function ensureDailyExpensesArea(
  familyId: string,
): Promise<string | null> {
  const userId = auth.currentUser?.uid;
  if (!userId) throw new Error("Sign in to load your budget.");
  const familyRef = doc(db, "families", familyId);
  const retry = Symbol("reload-daily-area");
  for (let attempt = 0; attempt < 5; attempt++) {
    // Read the family revision before the authorized query. Reading a missing
    // budget-area document directly is denied by the existing security rules.
    const initialFamily = await getDoc(familyRef);
    const initialRevision = initialFamily.data()?.setup?.dailyAreaRevision ?? 0;
    const areas = await getBudgetAreas(familyId, true);
    const result = await runTransaction<string | null | typeof retry>(
      db,
      async (tx) => {
        const [family, member, profile] = await Promise.all([
          tx.get(familyRef),
          tx.get(doc(db, "familyMembers", `${familyId}_${userId}`)),
          tx.get(doc(db, "users", userId)),
        ]);
        if (
          auth.currentUser?.uid !== userId ||
          !family.exists() ||
          family.data().status !== "active" ||
          member.data()?.status !== "active" ||
          profile.data()?.activeFamilyId !== familyId
        )
          throw new Error("Reload your current family to continue.");
        const revision = family.data().setup?.dailyAreaRevision ?? 0;
        // If another initialization committed, reload the query before deciding to
        // seed. A transaction retry must not reuse an earlier empty area snapshot.
        if (revision !== initialRevision) return retry;
        const savedId = family.data().setup?.dailyAreaId as string | undefined;
        const existingId = resolveDailyExpensesAreaId(areas, savedId);
        if (member.data()?.role !== "admin") return existingId;
        // Deterministic fallback plus the family transaction prevents duplicates on
        // simultaneous opens, retries, or an old installation with no daily area.
        const areaRef = doc(
          db,
          "budgetAreas",
          existingId || `${familyId}_daily_expenses`,
        );
        const area = areas.some((item) => item.id === areaRef.id)
          ? await tx.get(areaRef)
          : null;
        if (area?.exists() && area.data().familyId !== familyId)
          throw new Error("This budget area does not belong to your family.");
        let changed = false;
        if (area?.exists()) {
          if (
            area.data().name !== DAILY_EXPENSES_NAME ||
            !area.data().isDailyExpenses ||
            area.data().isArchived
          ) {
            tx.update(areaRef, {
              name: DAILY_EXPENSES_NAME,
              isDailyExpenses: true,
              isArchived: false,
            });
            changed = true;
          }
        } else {
          seedFinanceData(familyId, userId, areaRef, tx);
          changed = true;
          // Preserve a custom default used for entering transactions.
          if (areas.some((item) => item.isDefault && !item.isArchived))
            tx.update(areaRef, { isDefault: false });
        }
        if (
          changed ||
          savedId !== areaRef.id ||
          !family.data().setup?.dailyAreaSeeded
        )
          tx.update(familyRef, {
            "setup.dailyAreaId": areaRef.id,
            "setup.dailyAreaSeeded": true,
            "setup.dailyAreaRevision": revision + 1,
          });
        return areaRef.id;
      },
    );
    if (result !== retry) return result;
  }
  throw new Error("Your daily area is being updated. Please retry.");
}

export const addBudgetArea = async (
  familyId: string,
  userId: string,
  name: string,
) => {
  await addDoc(collection(db, "budgetAreas"), {
    name,
    familyId,
    isDefault: false,
    isArchived: false,
    createdBy: userId,
    createdAt: serverTimestamp(),
  });
};

export const setDefaultBudgetArea = async (
  familyId: string,
  budgetAreaId: string,
) => {
  const budgetAreas = await getBudgetAreas(familyId);
  const batch = writeBatch(db);

  budgetAreas.forEach((budgetArea) => {
    batch.update(doc(db, "budgetAreas", budgetArea.id), {
      isDefault: budgetArea.id === budgetAreaId,
    });
  });

  await batch.commit();
};

export const archiveBudgetArea = async (
  familyId: string,
  budgetAreaId: string,
) => {
  const budgetAreas = await getBudgetAreas(familyId);
  const budgetAreaToArchive = budgetAreas.find(
    (area) => area.id === budgetAreaId,
  );

  if (budgetAreaToArchive?.isDailyExpenses)
    throw new Error("Daily Expenses is required for your daily budget.");

  await updateDoc(doc(db, "budgetAreas", budgetAreaId), {
    isArchived: true,
    isDefault: false,
  });

  if (budgetAreaToArchive?.isDefault) {
    const nextDefault = budgetAreas.find((area) => area.id !== budgetAreaId);

    if (nextDefault) {
      await setDefaultBudgetArea(familyId, nextDefault.id);
    }
  }
};

export const updateBudgetAreaName = async (
  budgetAreaId: string,
  name: string,
) => {
  const area = await getDoc(doc(db, "budgetAreas", budgetAreaId));
  if (area.data()?.isDailyExpenses && name !== DAILY_EXPENSES_NAME)
    throw new Error("Daily Expenses keeps its name for your daily budget.");
  await updateDoc(doc(db, "budgetAreas", budgetAreaId), {
    name,
  });
};
