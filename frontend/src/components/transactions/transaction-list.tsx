"use client";

import { CategorySwatch } from "@/components/common";
import { MONTH_NAMES, formatAmount, formatDayHeading, parseISODate } from "@/lib/format";
import type { Transaction } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface DayGroup {
  date: string;
  items: Transaction[];
  /** Income minus expenses for the day, in paisa to avoid float errors. */
  netPaisa: number;
}

const toPaisa = (amount: string) => Math.round(Number(amount) * 100);

/** Group a (date-sorted) list into days, keeping the order. */
export function groupByDay(transactions: Transaction[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const txn of transactions) {
    let group = groups[groups.length - 1];
    if (!group || group.date !== txn.date) {
      group = { date: txn.date, items: [], netPaisa: 0 };
      groups.push(group);
    }
    group.items.push(txn);
    group.netPaisa += txn.type === "income" ? toPaisa(txn.amount) : -toPaisa(txn.amount);
  }
  return groups;
}

/** "04 Dec": the short date printed in a statement's first column. */
export function shortDate(iso: string): string {
  const d = parseISODate(iso);
  return `${String(d.getDate()).padStart(2, "0")} ${MONTH_NAMES[d.getMonth()].slice(0, 3)}`;
}

// Date | Description | Category | Amount. The category column folds under the description on phones.
const COLUMNS = "grid grid-cols-[3.75rem_minmax(0,1fr)_auto] sm:grid-cols-[4.5rem_minmax(0,1fr)_11rem_9rem] items-baseline gap-x-3";

export function LedgerHeader({ className }: { className?: string }) {
  return (
    <div className={cn(COLUMNS, "eyebrow border-b border-rule px-2 pb-1.5", className)}>
      <span>Date</span>
      <span>Description</span>
      <span className="hidden sm:block">Category</span>
      <span className="text-right">BDT</span>
    </div>
  );
}

export function TransactionRow({
  txn,
  onSelect,
  showDate = true,
}: {
  txn: Transaction;
  onSelect?: (txn: Transaction) => void;
  showDate?: boolean;
}) {
  const income = txn.type === "income";
  const content = (
    <>
      <span className="figure text-[13px] text-muted-foreground">{showDate ? shortDate(txn.date) : ""}</span>
      <span className="min-w-0 text-left">
        <span className="block truncate text-sm">{txn.note || txn.category.name}</span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground sm:hidden">
          <CategorySwatch color={txn.category.color} className="size-2" />
          {txn.category.name}
        </span>
      </span>
      <span className="hidden min-w-0 items-center gap-2 text-sm text-muted-foreground sm:flex">
        <CategorySwatch color={txn.category.color} />
        <span className="truncate">{txn.category.name}</span>
      </span>
      <span className={cn("figure text-right text-sm", income ? "text-income" : "text-foreground")}>
        {formatAmount(income ? txn.amount : -Number(txn.amount), { signed: income })}
      </span>
    </>
  );
  const rowClasses = cn(COLUMNS, "w-full border-b border-border px-2 py-2.5");
  return onSelect ? (
    <button
      type="button"
      onClick={() => onSelect(txn)}
      className={cn(rowClasses, "cursor-pointer transition-colors hover:bg-accent/70 focus-visible:bg-accent focus-visible:outline-none")}
    >
      {content}
    </button>
  ) : (
    <div className={rowClasses}>{content}</div>
  );
}

export function TransactionList({
  transactions,
  onSelect,
}: {
  transactions: Transaction[];
  onSelect?: (txn: Transaction) => void;
}) {
  return (
    <div>
      <LedgerHeader />
      {groupByDay(transactions).map((group) => (
        <section key={group.date} aria-label={formatDayHeading(group.date)}>
          {group.items.map((txn, i) => (
            <TransactionRow key={txn.id} txn={txn} onSelect={onSelect} showDate={i === 0} />
          ))}
          <div className="flex items-baseline justify-between border-b border-foreground/30 bg-muted/40 px-2 py-1.5 text-xs text-muted-foreground">
            <span>Day total</span>
            <span className="figure">{formatAmount(group.netPaisa / 100, { signed: true })}</span>
          </div>
        </section>
      ))}
    </div>
  );
}
