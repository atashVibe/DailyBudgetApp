export type BusinessReportData = {
  familyId: string;
  entries: {
    id: string;
    familyId: string;
    budgetAreaId?: string;
    categoryId?: string;
    category?: string;
    date?: string;
    type: string;
    amount: number;
  }[];
  areas: { id: string; name: string }[];
  categories: {
    id: string;
    name: string;
    budgetAreaId?: string;
    isArchived?: boolean;
  }[];
};
export type BusinessTaxSummary = {
  familyId: string;
  areaId: string;
  areaName: string;
  year: number;
  start: string;
  end: string;
  recordedIncome: number;
  cashback: number;
  grossExpenses: number;
  refunds: number;
  netExpenses: number;
  entryCount: number;
  undatedEntries: number;
  categories: {
    key: string;
    name: string;
    qualifier: string;
    amount: number;
  }[];
};
export function validReportDate(value: unknown): value is string;
export function calculateBusinessTaxSummary(
  data: BusinessReportData,
  areaId: string,
  year: number,
): BusinessTaxSummary;
