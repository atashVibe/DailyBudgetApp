import {
  collection,
  doc,
  serverTimestamp,
  type DocumentReference,
  type Transaction,
} from "firebase/firestore";
import { DEFAULT_BUDGET_AREAS } from "../constants/defaultFinanceData";
import { db } from "./auth";

// Called after membership exists, in the same transaction as setup or deferral.
// Existing areas/categories are adopted by ID rather than reseeded.
export function seedFinanceData(
  familyId: string,
  userId: string,
  budgetAreaRef: DocumentReference,
  batch: Transaction,
) {
  const area = DEFAULT_BUDGET_AREAS[0];
  batch.set(budgetAreaRef, {
    name: area.name,
    familyId,
    isDefault: area.isDefault,
    isDailyExpenses: true,
    isArchived: false,
    createdBy: userId,
    createdAt: serverTimestamp(),
  });

  for (const category of area.categories) {
    batch.set(doc(collection(db, "categories")), {
      name: category.name,
      type: category.type,
      budgetAreaId: budgetAreaRef.id,
      familyId,
      isDefault: category.isDefault,
      isArchived: false,
      createdBy: userId,
      createdAt: serverTimestamp(),
    });
  }
}
