"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CopyIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { PageHeader } from "@/components/app-shell";
import { CategorySwatch, EmptyState, ErrorMessage, MonthPicker } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { BudgetBar, Skeleton } from "@/components/ui/misc";
import { useBudgets, useCategories, useCopyPreviousBudgets, useDeleteBudget, useSaveBudget } from "@/hooks/useFinance";
import { budgetLevel, formatAmount, formatPercent } from "@/lib/format";
import { handleFormError } from "@/lib/forms";
import { currentMonth, formatMonth, shiftMonth } from "@/lib/month";
import { budgetSchema, type BudgetValues } from "@/lib/schemas";
import type { Budget } from "@/lib/types";
import { cn } from "@/lib/utils";

function BudgetDialog({
  open,
  onOpenChange,
  month,
  budget,
  usedCategoryIds,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  month: string;
  budget?: Budget;
  usedCategoryIds: number[];
}) {
  const categories = useCategories();
  const save = useSaveBudget();
  const options = (categories.data ?? []).filter(
    (c) => c.type === "expense" && (c.id === budget?.category.id || !usedCategoryIds.includes(c.id)),
  );
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<BudgetValues>({
    resolver: zodResolver(budgetSchema),
    values: { category_id: budget ? String(budget.category.id) : "", amount: budget ? budget.amount.replace(/\.00$/, "") : "" },
  });

  async function onSubmit(values: BudgetValues) {
    try {
      await save.mutateAsync({
        id: budget?.id,
        data: budget
          ? { amount: values.amount, category_id: Number(values.category_id) }
          : { amount: values.amount, category_id: Number(values.category_id), month },
      });
      toast.success(budget ? "Budget updated" : "Budget added");
      onOpenChange(false);
    } catch (error) {
      handleFormError(error, setError, ["category_id", "amount"]);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{budget ? "Edit budget" : "New budget"}</DialogTitle>
          <DialogDescription>Monthly limit for {formatMonth(month)}.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4" noValidate>
          <Field label="Category" htmlFor="budget-category" error={errors.category_id?.message}>
            <Select id="budget-category" aria-invalid={!!errors.category_id} {...register("category_id")}>
              <option value="">Choose an expense category…</option>
              {options.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Monthly limit (৳)" htmlFor="budget-amount" error={errors.amount?.message}>
            <Input id="budget-amount" className="figure" inputMode="decimal" placeholder="12000" aria-invalid={!!errors.amount} {...register("amount")} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : "Save budget"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function BudgetsPage() {
  const [month, setMonth] = useState(currentMonth);
  const [dialog, setDialog] = useState<{ open: boolean; budget?: Budget }>({ open: false });
  const budgets = useBudgets(month);
  const copy = useCopyPreviousBudgets();
  const remove = useDeleteBudget();

  const rows = budgets.data ?? [];
  const totalLimit = rows.reduce((sum, b) => sum + Number(b.amount), 0);
  const totalSpent = rows.reduce((sum, b) => sum + Number(b.spent), 0);

  async function copyPrevious() {
    try {
      const created = await copy.mutateAsync(month);
      if (created.length) toast.success(`Copied ${created.length} budget${created.length === 1 ? "" : "s"} from ${formatMonth(shiftMonth(month, -1))}`);
      else toast.info(`Nothing to copy: ${formatMonth(shiftMonth(month, -1))} has no budgets that aren't already set here.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't copy budgets.");
    }
  }

  async function handleDelete(budget: Budget) {
    if (!window.confirm(`Delete the ${budget.category.name} budget for ${formatMonth(month)}?`)) return;
    try {
      await remove.mutateAsync(budget.id);
      toast.success("Budget deleted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't delete the budget.");
    }
  }

  return (
    <>
      <PageHeader
        eyebrow={formatMonth(month)}
        title="Budgets"
        description="A spending limit for each category, set month by month."
        actions={
          <>
            <MonthPicker value={month} onChange={setMonth} />
            <Button variant="outline" onClick={copyPrevious} disabled={copy.isPending}>
              <CopyIcon /> Copy last month
            </Button>
            <Button onClick={() => setDialog({ open: true })}>
              <PlusIcon /> New budget
            </Button>
          </>
        }
      />

      {budgets.isError && <ErrorMessage error={budgets.error} onRetry={() => budgets.refetch()} />}

      {budgets.isPending ? (
        <div className="grid gap-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title={`No budgets for ${formatMonth(month)}.`}
          description="Set a limit for categories like Food or Transport, or start from last month's budgets."
          action={
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={copyPrevious} disabled={copy.isPending}>
                <CopyIcon /> Copy last month
              </Button>
              <Button size="sm" onClick={() => setDialog({ open: true })}>
                <PlusIcon /> New budget
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <dl className="mb-10 grid grid-cols-3 border-y border-rule">
            {[
              { label: "Budgeted", value: formatAmount(totalLimit) },
              { label: "Spent", value: formatAmount(totalSpent) },
              {
                label: totalLimit - totalSpent >= 0 ? "Left to spend" : "Over budget",
                value: formatAmount(Math.abs(totalLimit - totalSpent)),
                tone: totalLimit - totalSpent < 0 ? "text-expense" : undefined,
              },
            ].map(({ label, value, tone }) => (
              <div key={label} className="border-border py-4 not-first:border-l not-first:pl-4 sm:not-first:pl-5">
                <dt className="eyebrow">{label}</dt>
                <dd className={cn("figure mt-1.5 text-lg leading-none sm:text-2xl", tone)}>{value}</dd>
              </div>
            ))}
          </dl>

          <div className="eyebrow hidden grid-cols-[minmax(0,1fr)_7.5rem_7.5rem_minmax(8rem,12rem)_4.5rem] gap-x-4 border-b border-rule px-2 pb-1.5 md:grid">
            <span>Category</span>
            <span className="text-right">Limit</span>
            <span className="text-right">Spent</span>
            <span>Used</span>
            <span />
          </div>
          <ul>
            {rows.map((b) => {
              const level = budgetLevel(b.percent);
              const left = Number(b.amount) - Number(b.spent);
              const tone = level === "over" ? "text-expense" : level === "warning" ? "text-warning" : "text-muted-foreground";
              return (
                <li
                  key={b.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-border px-2 py-3 md:grid-cols-[minmax(0,1fr)_7.5rem_7.5rem_minmax(8rem,12rem)_4.5rem]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <CategorySwatch color={b.category.color} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{b.category.name}</p>
                      <p className={cn("text-xs", tone)}>
                        {left >= 0 ? `${formatAmount(left)} left` : `${formatAmount(-left)} over`}
                      </p>
                    </div>
                  </div>
                  <span className="figure hidden text-right text-sm md:block">{formatAmount(b.amount)}</span>
                  <span className={cn("figure hidden text-right text-sm md:block", level !== "ok" && tone)}>{formatAmount(b.spent)}</span>
                  <div className="col-span-2 row-start-2 flex items-center gap-3 md:col-span-1 md:row-start-auto">
                    <BudgetBar percent={b.percent} label={`${b.category.name} budget used`} />
                    <span className={cn("figure w-12 shrink-0 text-right text-xs", tone)}>{formatPercent(b.percent)}</span>
                  </div>
                  <div className="col-start-2 row-start-1 flex justify-end md:col-start-auto md:row-start-auto">
                    <Button variant="ghost" size="icon" className="size-8" aria-label={`Edit ${b.category.name} budget`} onClick={() => setDialog({ open: true, budget: b })}>
                      <PencilIcon />
                    </Button>
                    <Button variant="ghost" size="icon" className="size-8" aria-label={`Delete ${b.category.name} budget`} onClick={() => handleDelete(b)}>
                      <Trash2Icon />
                    </Button>
                  </div>
                  <p className="figure col-span-2 text-xs text-muted-foreground md:hidden">
                    {formatAmount(b.spent)} of {formatAmount(b.amount)}
                  </p>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <BudgetDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        month={month}
        budget={dialog.budget}
        usedCategoryIds={rows.map((b) => b.category.id)}
      />
    </>
  );
}
