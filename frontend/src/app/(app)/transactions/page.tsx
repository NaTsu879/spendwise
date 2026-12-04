"use client";

import { PlusIcon, SearchIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { PageHeader } from "@/components/app-shell";
import { EmptyState, ErrorMessage, MonthPicker } from "@/components/common";
import { ExportDialog } from "@/components/transactions/export-dialog";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { TransactionList } from "@/components/transactions/transaction-list";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/misc";
import { useCategories, useTransactions } from "@/hooks/useFinance";
import { currentMonth, formatMonth, isValidMonth } from "@/lib/month";
import type { EntryType, Transaction } from "@/lib/types";

function useDebounced<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function TransactionsView() {
  const params = useSearchParams();
  const [month, setMonth] = useState(() => (isValidMonth(params.get("month")) ? params.get("month")! : currentMonth()));
  const [type, setType] = useState<EntryType | "">("");
  const [category, setCategory] = useState(params.get("category") ?? "");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<{ open: boolean; transaction?: Transaction }>({ open: false });

  const debouncedSearch = useDebounced(search.trim());
  const categories = useCategories();
  const query = useTransactions({ month, type, category, search: debouncedSearch, page });

  // Any filter change goes back to the first page.
  useEffect(() => setPage(1), [month, type, category, debouncedSearch]);

  const data = query.data;
  const totalPages = data ? Math.max(1, Math.ceil(data.count / 20)) : 1;
  const filtered = !!(type || category || debouncedSearch);
  const categoryOptions = (categories.data ?? []).filter((c) => !type || c.type === type);

  return (
    <>
      <PageHeader
        eyebrow="Ledger"
        title="Transactions"
        description={data ? `${data.count} ${data.count === 1 ? "entry" : "entries"} in ${formatMonth(month)}${filtered ? " matching your filters" : ""}` : undefined}
        actions={
          <>
            <ExportDialog month={month} />
            <Button onClick={() => setDialog({ open: true })}>
              <PlusIcon /> New entry
            </Button>
          </>
        }
      />

      <div className="mb-6 grid gap-2 sm:grid-cols-[auto_1fr_9rem_11rem]">
        <MonthPicker value={month} onChange={setMonth} />
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search notes…"
            aria-label="Search notes"
            className="h-9 pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          aria-label="Type"
          className="h-9"
          value={type}
          onChange={(e) => {
            setType(e.target.value as EntryType | "");
            setCategory("");
          }}
        >
          <option value="">All types</option>
          <option value="expense">Expenses</option>
          <option value="income">Income</option>
        </Select>
        <Select aria-label="Category" className="h-9" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categoryOptions.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>

      {query.isError && <ErrorMessage error={query.error} onRetry={() => query.refetch()} />}

      {query.isPending ? (
        <div className="grid gap-2">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <Skeleton key={i} className="h-9" />
          ))}
        </div>
      ) : data && data.results.length > 0 ? (
        <div className={query.isPlaceholderData ? "opacity-60 transition-opacity" : undefined}>
          <TransactionList transactions={data.results} onSelect={(t) => setDialog({ open: true, transaction: t })} />
          {totalPages > 1 && (
            <nav className="mt-6 flex items-center justify-between gap-2" aria-label="Pagination">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <span className="figure text-xs text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </nav>
          )}
        </div>
      ) : (
        <EmptyState
          title={filtered ? "No entries match these filters." : "No entries this month."}
          description={filtered ? "Try a different search or category." : "Add your income and expenses to see them here."}
          action={
            filtered ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setType("");
                  setCategory("");
                  setSearch("");
                }}
              >
                Clear filters
              </Button>
            ) : (
              <Button size="sm" onClick={() => setDialog({ open: true })}>
                <PlusIcon /> Add transaction
              </Button>
            )
          }
        />
      )}

      <TransactionDialog
        open={dialog.open}
        transaction={dialog.transaction}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
      />
    </>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense>
      <TransactionsView />
    </Suspense>
  );
}
