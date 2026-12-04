// Shapes returned by the Django API. Money is always a decimal string ("1234.50"), never a float.

export type EntryType = "income" | "expense";

export interface User {
  id: number;
  email: string;
  name: string;
  date_joined: string;
}

export interface AuthResponse {
  access: string;
  user: User;
}

export interface Category {
  id: number;
  name: string;
  type: EntryType;
  color: string;
  icon: string;
  transaction_count?: number;
}

export type CategorySummary = Omit<Category, "transaction_count">;

export interface Transaction {
  id: number;
  type: EntryType;
  amount: string;
  category: CategorySummary;
  date: string; // YYYY-MM-DD
  note: string;
  created_at: string;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Budget {
  id: number;
  category: CategorySummary;
  month: string; // YYYY-MM
  amount: string;
  spent: string;
  percent: number | null;
}

export interface CategoryTotal {
  category_id: number;
  category: string;
  color: string;
  icon: string;
  total: string;
  count: number;
}

export interface BudgetProgress {
  id: number;
  category_id: number;
  category: string;
  color: string;
  icon: string;
  limit: string;
  spent: string;
  percent: number | null;
}

export interface Summary {
  month: string;
  income: string;
  expenses: string;
  balance: string;
  savings_rate: number | null;
  transaction_count: number;
  by_category: CategoryTotal[];
  budgets: BudgetProgress[];
}

export interface TrendPoint {
  month: string;
  income: string;
  expenses: string;
  balance: string;
}
