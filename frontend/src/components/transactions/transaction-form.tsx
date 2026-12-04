"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { toISODate } from "@/lib/format";
import { transactionSchema, type TransactionValues } from "@/lib/schemas";
import type { Category, EntryType, Transaction } from "@/lib/types";
import { cn } from "@/lib/utils";

export const TRANSACTION_FIELDS = ["type", "category_id", "amount", "date", "note"] as const;

export function transactionDefaults(transaction?: Transaction, type: EntryType = "expense"): TransactionValues {
  return transaction
    ? {
        type: transaction.type,
        category_id: String(transaction.category.id),
        amount: transaction.amount.replace(/\.00$/, ""),
        date: transaction.date,
        note: transaction.note,
      }
    : { type, category_id: "", amount: "", date: toISODate(new Date()), note: "" };
}

/** Add/edit form. Pure: it gets categories as a prop and hands validated values to onSubmit. */
export function TransactionForm({
  categories,
  transaction,
  onSubmit,
  onCancel,
  submitLabel,
  footerStart,
}: {
  categories: Category[];
  transaction?: Transaction;
  onSubmit: (values: TransactionValues, form: ReturnType<typeof useForm<TransactionValues>>) => Promise<void> | void;
  onCancel?: () => void;
  submitLabel?: string;
  footerStart?: React.ReactNode;
}) {
  const form = useForm<TransactionValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: transactionDefaults(transaction),
  });
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = form;

  const type = watch("type");
  const options = categories.filter((c) => c.type === type);

  // Switching between income and expense clears a category of the other type.
  useEffect(() => {
    const current = categories.find((c) => String(c.id) === getValues("category_id"));
    if (current && current.type !== type) setValue("category_id", "");
  }, [type, categories, getValues, setValue]);

  return (
    <form onSubmit={handleSubmit((values) => onSubmit(values, form))} className="grid gap-4" noValidate>
      <div role="radiogroup" aria-label="Type" className="grid grid-cols-2 rounded-sm border border-foreground/25">
        {(["expense", "income"] as const).map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={type === option}
            onClick={() => setValue("type", option, { shouldValidate: true })}
            className={cn(
              "py-2 text-sm font-medium capitalize text-muted-foreground transition-colors first:border-r first:border-foreground/25 hover:text-foreground",
              type === option && option === "income" && "bg-income text-background hover:text-background",
              type === option && option === "expense" && "bg-expense text-background hover:text-background",
            )}
          >
            {option}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount (৳)" htmlFor="amount" error={errors.amount?.message}>
          <Input
            id="amount"
            className="figure"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            aria-invalid={!!errors.amount}
            aria-describedby={errors.amount ? "amount-error" : undefined}
            {...register("amount")}
          />
        </Field>
        <Field label="Date" htmlFor="date" error={errors.date?.message}>
          <Input id="date" type="date" aria-invalid={!!errors.date} {...register("date")} />
        </Field>
      </div>

      <Field label="Category" htmlFor="category_id" error={errors.category_id?.message}>
        <Select id="category_id" aria-invalid={!!errors.category_id} {...register("category_id")}>
          <option value="">Choose a category…</option>
          {options.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Note" htmlFor="note" error={errors.note?.message}>
        <Textarea id="note" rows={2} placeholder="Optional, e.g. lunch with the team" {...register("note")} />
      </Field>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
        {footerStart}
        <div className="flex flex-col-reverse gap-2 sm:ml-auto sm:flex-row">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : (submitLabel ?? (transaction ? "Save changes" : "Add transaction"))}
          </Button>
        </div>
      </div>
    </form>
  );
}
