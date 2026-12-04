"use client";

import { PlusIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { PageHeader } from "@/components/app-shell";
import { CategoryBreakdown, IncomeExpenseBar } from "@/components/charts/charts";
import { CategorySwatch, EmptyState, ErrorMessage, MonthPicker } from "@/components/common";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { LedgerHeader, TransactionRow } from "@/components/transactions/transaction-list";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BudgetBar, Skeleton } from "@/components/ui/misc";
import { useAuth } from "@/hooks/useAuth";
import { useSummary, useTransactions, useTrend } from "@/hooks/useFinance";
import { budgetLevel, formatAmount, formatPercent } from "@/lib/format";
import { currentMonth, formatMonth } from "@/lib/month";
import type { Transaction } from "@/lib/types";
import { cn } from "@/lib/utils";

function Figure({
  label,
  value,
  note,
  tone,
  loading,
}: {
  label: string;
  value: string;
  note?: string;
  tone?: "income" | "expense";
  loading: boolean;
}) {
  return (
    <div className="px-0 py-4 sm:px-5 sm:first:pl-0">
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1.5">
        {loading ? (
          <Skeleton className="h-8 w-32" />
        ) : (
          <span className={cn("figure block text-[1.7rem] leading-none", tone === "income" && "text-income", tone === "expense" && "text-expense")}>
            {value}
          </span>
        )}
        {note && !loading && <span className="mt-1.5 block text-xs text-muted-foreground">{note}</span>}
      </dd>
    </div>
  );
}

function SectionLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-sm text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary">
      {children}
    </Link>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [month, setMonth] = useState(currentMonth);
  const [dialog, setDialog] = useState<{ open: boolean; transaction?: Transaction }>({ open: false });

  const summary = useSummary(month);
  const trend = useTrend(6, month);
  const recent = useTransactions({ month, page_size: 6 });
  const s = summary.data;
  const loading = summary.isPending;

  return (
    <>
      <PageHeader
        eyebrow="Monthly statement"
        title={formatMonth(month)}
        description={
          <>
            Prepared for {user?.name}
            {s ? ` · ${s.transaction_count} ${s.transaction_count === 1 ? "entry" : "entries"}` : ""}
          </>
        }
        actions={
          <>
            <MonthPicker value={month} onChange={setMonth} />
            <Button onClick={() => setDialog({ open: true })}>
              <PlusIcon /> New entry
            </Button>
          </>
        }
      />

      {summary.isError && <ErrorMessage error={summary.error} onRetry={() => summary.refetch()} />}

      <dl className="grid grid-cols-2 border-y border-rule sm:divide-x sm:divide-border lg:grid-cols-4">
        <Figure label="Money in" value={formatAmount(s?.income ?? 0)} tone="income" loading={loading} />
        <Figure label="Money out" value={formatAmount(s?.expenses ?? 0)} tone="expense" loading={loading} />
        <Figure label="Balance" value={formatAmount(s?.balance ?? 0)} loading={loading} />
        <Figure
          label="Kept"
          value={formatPercent(s?.savings_rate)}
          note={s?.savings_rate == null ? "No income recorded yet" : "of income saved"}
          loading={loading}
        />
      </dl>

      <div className="mt-12 grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Where it went</CardTitle>
            <SectionLink href="/transactions">All transactions</SectionLink>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-64" />
            ) : s && s.by_category.length > 0 ? (
              <CategoryBreakdown data={s.by_category} limit={6} />
            ) : (
              <EmptyState title="No spending this month." description="Expenses you record will be broken down here." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Six months</CardTitle>
            <span className="eyebrow">Income against expenses</span>
          </CardHeader>
          <CardContent>{trend.isPending ? <Skeleton className="h-64" /> : <IncomeExpenseBar data={trend.data ?? []} />}</CardContent>
        </Card>
      </div>

      <div className="mt-12 grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Budgets</CardTitle>
            <SectionLink href="/budgets">Manage</SectionLink>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-48" />
            ) : s && s.budgets.length > 0 ? (
              <ul>
                {s.budgets.map((b) => {
                  const level = budgetLevel(b.percent);
                  return (
                    <li key={b.id} className="border-b border-border py-2.5">
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="flex min-w-0 items-center gap-2">
                          <CategorySwatch color={b.color} />
                          <span className="truncate">{b.category}</span>
                        </span>
                        <span className="figure text-[13px] text-muted-foreground">
                          <span className={cn("text-foreground", level === "over" && "text-expense", level === "warning" && "text-warning")}>
                            {formatAmount(b.spent)}
                          </span>{" "}
                          / {formatAmount(b.limit)}
                        </span>
                      </div>
                      <BudgetBar percent={b.percent} label={`${b.category} budget used`} className="mt-2" />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState
                title="No budgets for this month."
                action={
                  <Button size="sm" variant="outline" asChild>
                    <Link href="/budgets">Set a budget</Link>
                  </Button>
                }
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Latest entries</CardTitle>
            <SectionLink href="/transactions">See all</SectionLink>
          </CardHeader>
          <CardContent>
            {recent.isPending ? (
              <Skeleton className="h-48" />
            ) : recent.data && recent.data.results.length > 0 ? (
              <div>
                <LedgerHeader />
                {recent.data.results.map((txn) => (
                  <TransactionRow key={txn.id} txn={txn} onSelect={(t) => setDialog({ open: true, transaction: t })} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="Nothing recorded yet."
                action={
                  <Button size="sm" onClick={() => setDialog({ open: true })}>
                    <PlusIcon /> Record the first entry
                  </Button>
                }
              />
            )}
          </CardContent>
        </Card>
      </div>

      <TransactionDialog
        open={dialog.open}
        transaction={dialog.transaction}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
      />
    </>
  );
}
