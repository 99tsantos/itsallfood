import { request } from "./client";

export type ExpenseSource = "ESTIMATE" | "MANUAL" | "RECEIPT";

export type Expense = {
  id: string;
  /** Integer minor units (cents), same rule as price observations. */
  amountMinor: number;
  currency: string;
  /** Server-stamped; MANUAL adds are always "today". */
  spentAt: string;
  source: ExpenseSource;
  /** ESTIMATE rows carry the shopping-list name as their note. */
  note?: string | null;
  ingredient?: { name: string } | null;
  supermarket?: { name: string } | null;
  shoppingList?: { name: string } | null;
};

export type ExpenseTotal = {
  currency: string;
  totalMinor: number;
};

export type ExpenseMonth = {
  /** The requested "YYYY-MM" (local calendar month), echoed back. */
  month: string;
  /** One honest total per currency — never FX-converted. */
  totals: ExpenseTotal[];
  rows: Expense[];
};

// The window is the device's local calendar month: the API can't see the
// timezone, so the boundaries are computed here and sent as instants.
export const getExpenses = (month: string): Promise<ExpenseMonth> => {
  const [year, monthIndex] = month.split("-").map(Number);
  const params = new URLSearchParams({
    month,
    from: new Date(year, monthIndex - 1, 1).toISOString(),
    to: new Date(year, monthIndex, 1).toISOString(),
  });
  return request<ExpenseMonth>(`/expenses?${params.toString()}`);
};

// One-line add: amount + currency + optional ingredient/store/note.
// spentAt and source are decided by the API (today, MANUAL).
export const createExpense = (payload: {
  amountMinor: number;
  currency: string;
  ingredientId?: string | null;
  supermarketId?: string | null;
  note?: string | null;
}): Promise<Expense> =>
  request<Expense>("/expenses", {
    method: "POST",
    body: JSON.stringify(payload),
  });

// Only MANUAL rows can be deleted; ESTIMATE rows answer 409 (locked evidence).
export const deleteExpense = (id: string): Promise<void> =>
  request<void>(`/expenses/${id}`, { method: "DELETE" });
