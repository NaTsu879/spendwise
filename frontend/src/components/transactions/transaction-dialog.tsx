"use client";

import { Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { TRANSACTION_FIELDS, TransactionForm } from "@/components/transactions/transaction-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/misc";
import { useCategories, useDeleteTransaction, useSaveTransaction } from "@/hooks/useFinance";
import { formatBDT } from "@/lib/format";
import { handleFormError } from "@/lib/forms";
import type { Transaction } from "@/lib/types";

export function TransactionDialog({
  open,
  onOpenChange,
  transaction,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction?: Transaction;
}) {
  const categories = useCategories();
  const save = useSaveTransaction();
  const remove = useDeleteTransaction();

  async function handleDelete() {
    if (!transaction) return;
    if (!window.confirm(`Delete this ${formatBDT(transaction.amount)} ${transaction.type}?`)) return;
    try {
      await remove.mutateAsync(transaction.id);
      toast.success("Transaction deleted");
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't delete the transaction.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{transaction ? "Edit transaction" : "Add transaction"}</DialogTitle>
          <DialogDescription>{transaction ? "Change or remove this entry." : "A new line in your ledger. Amounts are in taka (৳)."}</DialogDescription>
        </DialogHeader>
        {categories.isPending ? (
          <div className="grid gap-3">
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
            <Skeleton className="h-16" />
          </div>
        ) : (
          <TransactionForm
            key={transaction?.id ?? "new"}
            categories={categories.data ?? []}
            transaction={transaction}
            onCancel={() => onOpenChange(false)}
            onSubmit={async (values, form) => {
              try {
                await save.mutateAsync({
                  id: transaction?.id,
                  data: { ...values, category_id: Number(values.category_id) },
                });
                toast.success(transaction ? "Transaction updated" : "Transaction added");
                onOpenChange(false);
              } catch (error) {
                handleFormError(error, form.setError, TRANSACTION_FIELDS);
              }
            }}
            footerStart={
              transaction && (
                <Button type="button" variant="ghost" className="text-destructive" onClick={handleDelete} disabled={remove.isPending}>
                  <Trash2Icon /> Delete
                </Button>
              )
            }
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
