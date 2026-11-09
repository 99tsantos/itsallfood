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
  /** The requested "YYYY-MM" window, echoed back. */
  month: string;
  /** One honest total per currency — never FX-converted. */
  totals: ExpenseTotal[];
  rows: Expense[];
};

export const getExpenses = (month: string): Promise<ExpenseMonth> =>
  request<ExpenseMonth>(`/expenses?month=${encodeURIComponent(month)}`);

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
