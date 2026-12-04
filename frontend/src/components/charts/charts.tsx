"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { CategorySwatch } from "@/components/common";
import { formatAmount, formatBDT, formatCompactBDT, formatPercent } from "@/lib/format";
import { formatMonth } from "@/lib/month";
import type { CategoryTotal, TrendPoint } from "@/lib/types";

const tooltipStyle = {
  backgroundColor: "var(--popover)",
  border: "1px solid var(--rule)",
  borderRadius: 2,
  color: "var(--popover-foreground)",
  fontSize: 12,
  fontFamily: "var(--font-mono)",
  boxShadow: "none",
};

/**
 * Spending by category as a ruled table with a thin bar in each row: easier to read exact amounts
 * from than a doughnut, and it prints the same way a statement would.
 */
export function CategoryBreakdown({ data, limit = 8 }: { data: CategoryTotal[]; limit?: number }) {
  const total = data.reduce((sum, row) => sum + Number(row.total), 0);
  const largest = Math.max(...data.map((row) => Number(row.total)), 1);
  const shown = data.slice(0, limit);
  const rest = data.slice(limit).reduce((sum, row) => sum + Number(row.total), 0);

  return (
    <div>
      <div className="eyebrow grid grid-cols-[minmax(0,1fr)_6.5rem_3.5rem] gap-x-3 border-b border-rule pb-1.5">
        <span>Category</span>
        <span className="text-right">BDT</span>
        <span className="text-right">Share</span>
      </div>
      <ul>
        {shown.map((row) => {
          const value = Number(row.total);
          return (
            <li key={row.category_id} className="border-b border-border py-2">
              <div className="grid grid-cols-[minmax(0,1fr)_6.5rem_3.5rem] items-baseline gap-x-3 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <CategorySwatch color={row.color} />
                  <span className="truncate">{row.category}</span>
                  <span className="figure text-xs text-muted-foreground">×{row.count}</span>
                </span>
                <span className="figure text-right">{formatAmount(value)}</span>
                <span className="figure text-right text-xs text-muted-foreground">
                  {formatPercent(total ? (value / total) * 100 : 0)}
                </span>
              </div>
              <div className="mt-1.5 h-[3px] bg-muted">
                <div className="h-full bg-foreground/60" style={{ width: `${(value / largest) * 100}%` }} />
              </div>
            </li>
          );
        })}
        {rest > 0 && (
          <li className="grid grid-cols-[minmax(0,1fr)_6.5rem_3.5rem] gap-x-3 border-b border-border py-2 text-sm text-muted-foreground">
            <span>{data.length - limit} more</span>
            <span className="figure text-right">{formatAmount(rest)}</span>
            <span />
          </li>
        )}
      </ul>
      <div className="grid grid-cols-[minmax(0,1fr)_6.5rem_3.5rem] gap-x-3 border-b-[3px] border-double border-rule py-2 text-sm font-medium">
        <span>Total spent</span>
        <span className="figure text-right">{formatAmount(total)}</span>
        <span />
      </div>
    </div>
  );
}

/** Income vs expenses per month, in the ledger's green and red. */
export function IncomeExpenseBar({ data }: { data: TrendPoint[] }) {
  const rows = data.map((point) => ({
    label: formatMonth(point.month, "short"),
    month: point.month,
    Income: Number(point.income),
    Expenses: Number(point.expenses),
  }));
  return (
    <figure>
      <figcaption className="mb-3 flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-2.5 bg-income" /> Income
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-2.5 bg-expense" /> Expenses
        </span>
      </figcaption>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 4, right: 0, left: 0, bottom: 0 }} barGap={2} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="2 3" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: "var(--rule)" }}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" }}
            />
            <YAxis
              tickFormatter={formatCompactBDT}
              tickLine={false}
              axisLine={false}
              width={52}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" }}
            />
            <Tooltip
              formatter={(value) => formatBDT(Number(value), { decimals: "always" })}
              labelFormatter={(_, payload) => (payload?.[0] ? formatMonth(payload[0].payload.month) : "")}
              contentStyle={tooltipStyle}
              cursor={{ fill: "var(--accent)" }}
            />
            <Bar dataKey="Income" fill="var(--income)" maxBarSize={22} />
            <Bar dataKey="Expenses" fill="var(--expense)" maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
