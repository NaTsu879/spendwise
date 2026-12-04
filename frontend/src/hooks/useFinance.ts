"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api";
import type { Budget, Category, EntryType, Paginated, Summary, Transaction, TrendPoint } from "@/lib/types";

/** After any money change, these views may be out of date. */
function invalidateMoney(qc: QueryClient) {
  for (const key of ["transactions", "summary", "trend", "budgets", "categories"]) {
    qc.invalidateQueries({ queryKey: [key] });
  }
}

// ---------------------------------------------------------------- categories

export function useCategories() {
  return useQuery({ queryKey: ["categories"], queryFn: () => api<Category[]>("/categories/") });
}

export type CategoryInput = Pick<Category, "name" | "type" | "color" | "icon">;

export function useSaveCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id?: number; data: CategoryInput }) =>
      id
        ? api<Category>(`/categories/${id}/`, { method: "PATCH", body: data })
        : api<Category>("/categories/", { method: "POST", body: data }),
    onSuccess: () => invalidateMoney(qc),
  });
}

export function useDeleteCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api(`/categories/${id}/`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["categories"] }),
  });
}

// ---------------------------------------------------------------- transactions

export interface TransactionFilters {
  month?: string;
  category?: string;
  type?: EntryType | "";
  search?: string;
  page?: number;
  page_size?: number;
}

export function useTransactions(filters: TransactionFilters) {
  return useQuery({
    queryKey: ["transactions", filters],
    queryFn: () => api<Paginated<Transaction>>("/transactions/", { query: { ...filters } }),
    placeholderData: keepPreviousData,
  });
}

export interface TransactionInput {
  type: EntryType;
  category_id: number;
  amount: string;
  date: string;
  note: string;
}

export function useSaveTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id?: number; data: TransactionInput }) =>
      id
        ? api<Transaction>(`/transactions/${id}/`, { method: "PATCH", body: data })
        : api<Transaction>("/transactions/", { method: "POST", body: data }),
    onSuccess: () => invalidateMoney(qc),
  });
}

export function useDeleteTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api(`/transactions/${id}/`, { method: "DELETE" }),
    onSuccess: () => invalidateMoney(qc),
  });
}

/** Download the CSV through the API client (it needs the access token, so a plain link won't do). */
export async function downloadTransactionsCsv(from: string, to: string) {
  const res = await api<Response>("/transactions/export/", { query: { from, to }, raw: true });
  const blob = await res.blob();
  const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "spendwise.csv";
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------- budgets

export function useBudgets(month: string) {
  return useQuery({ queryKey: ["budgets", month], queryFn: () => api<Budget[]>("/budgets/", { query: { month } }) });
}

export function useSaveBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id?: number; data: { category_id?: number; month?: string; amount: string } }) =>
      id
        ? api<Budget>(`/budgets/${id}/`, { method: "PATCH", body: data })
        : api<Budget>("/budgets/", { method: "POST", body: data }),
    onSuccess: () => invalidateMoney(qc),
  });
}

export function useDeleteBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api(`/budgets/${id}/`, { method: "DELETE" }),
    onSuccess: () => invalidateMoney(qc),
  });
}

export function useCopyPreviousBudgets() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (month: string) => api<Budget[]>("/budgets/copy-previous/", { method: "POST", body: { month } }),
    onSuccess: () => invalidateMoney(qc),
  });
}

// ---------------------------------------------------------------- summaries

export function useSummary(month: string) {
  return useQuery({
    queryKey: ["summary", month],
    queryFn: () => api<Summary>("/summary/", { query: { month } }),
    placeholderData: keepPreviousData,
  });
}

export function useTrend(months: number, end: string) {
  return useQuery({
    queryKey: ["trend", months, end],
    queryFn: () => api<TrendPoint[]>("/summary/trend/", { query: { months, end } }),
    placeholderData: keepPreviousData,
  });
}
