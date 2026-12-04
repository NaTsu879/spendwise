"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { PageHeader } from "@/components/app-shell";
import { CategorySwatch, EmptyState, ErrorMessage } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/misc";
import { useCategories, useDeleteCategory, useSaveCategory } from "@/hooks/useFinance";
import { ApiError } from "@/lib/api";
import { handleFormError } from "@/lib/forms";
import { categorySchema, type CategoryValues } from "@/lib/schemas";
import type { Category, EntryType } from "@/lib/types";
import { cn } from "@/lib/utils";

// Muted, ink-like colours that sit well on the paper background.
const COLORS = ["#b4533a", "#c08a2e", "#7d8a3a", "#4f7a52", "#2f6e73", "#33558b", "#5b4e8f", "#8f4b70", "#7a6a55", "#3f4a59"];

function CategoryDialog({
  open,
  onOpenChange,
  category,
  defaultType,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category?: Category;
  defaultType: EntryType;
}) {
  const save = useSaveCategory();
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CategoryValues>({
    resolver: zodResolver(categorySchema),
    values: category
      ? { name: category.name, type: category.type, color: category.color, icon: category.icon }
      : { name: "", type: defaultType, color: COLORS[0], icon: "📦" },
  });
  const color = watch("color");
  const inUse = (category?.transaction_count ?? 0) > 0;

  async function onSubmit(values: CategoryValues) {
    try {
      await save.mutateAsync({ id: category?.id, data: values });
      toast.success(category ? "Category updated" : "Category added");
      onOpenChange(false);
    } catch (error) {
      handleFormError(error, setError, ["name", "type", "color", "icon"]);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{category ? "Edit category" : "New category"}</DialogTitle>
          <DialogDescription>A name, and a colour to tell it apart in lists and charts.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4" noValidate>
          <div className="grid grid-cols-[1fr_9rem] gap-3">
            <Field label="Name" htmlFor="cat-name" error={errors.name?.message}>
              <Input id="cat-name" aria-invalid={!!errors.name} {...register("name")} />
            </Field>
            <Field
              label="Type"
              htmlFor="cat-type"
              error={errors.type?.message}
              hint={inUse ? "Locked: it has transactions." : undefined}
            >
              <Select id="cat-type" disabled={inUse} {...register("type")}>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </Select>
            </Field>
          </div>

          <fieldset className="grid gap-2">
            <legend className="mb-2 text-[13px] font-medium">Colour</legend>
            <div className="flex flex-wrap items-center gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Colour ${c}`}
                  aria-pressed={color === c}
                  onClick={() => setValue("color", c, { shouldValidate: true })}
                  className={cn("size-7 ring-offset-2 ring-offset-background", color === c && "ring-1 ring-foreground")}
                  style={{ backgroundColor: c }}
                />
              ))}
              <input
                type="color"
                aria-label="Custom colour"
                value={color}
                onChange={(e) => setValue("color", e.target.value, { shouldValidate: true })}
                className="size-7 cursor-pointer border-0 bg-transparent p-0"
              />
            </div>
            {errors.color && <p className="text-xs text-destructive">{errors.color.message}</p>}
          </fieldset>


          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : "Save category"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function CategoriesPage() {
  const router = useRouter();
  const categories = useCategories();
  const remove = useDeleteCategory();
  const [dialog, setDialog] = useState<{ open: boolean; category?: Category; type: EntryType }>({
    open: false,
    type: "expense",
  });

  async function handleDelete(category: Category) {
    if (!window.confirm(`Delete the "${category.name}" category?`)) return;
    try {
      await remove.mutateAsync(category.id);
      toast.success("Category deleted");
    } catch (error) {
      if (error instanceof ApiError && error.code === "category_in_use") {
        // Ask the user to move the transactions first, and take them straight there.
        toast.error(error.message, {
          action: { label: "Show them", onClick: () => router.push(`/transactions?category=${category.id}`) },
        });
      } else {
        toast.error(error instanceof Error ? error.message : "Couldn't delete the category.");
      }
    }
  }

  const groups: { type: EntryType; title: string }[] = [
    { type: "expense", title: "Expense categories" },
    { type: "income", title: "Income categories" },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Chart of accounts"
        title="Categories"
        description="How your entries are grouped. A category that has entries can't be deleted."
        actions={
          <Button onClick={() => setDialog({ open: true, type: "expense" })}>
            <PlusIcon /> New category
          </Button>
        }
      />

      {categories.isError && <ErrorMessage error={categories.error} onRetry={() => categories.refetch()} />}

      <div className="grid gap-x-12 gap-y-12 lg:grid-cols-2">
        {groups.map(({ type, title }) => {
          const items = (categories.data ?? []).filter((c) => c.type === type);
          return (
            <Card key={type}>
              <CardHeader>
                <CardTitle>{title}</CardTitle>
                <Button variant="link" size="sm" onClick={() => setDialog({ open: true, type })}>
                  Add {type} category
                </Button>
              </CardHeader>
              <CardContent>
                {categories.isPending ? (
                  <div className="grid gap-2">
                    {[0, 1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-10" />
                    ))}
                  </div>
                ) : items.length === 0 ? (
                  <EmptyState title={`No ${type} categories yet.`} />
                ) : (
                  <>
                    <div className="eyebrow grid grid-cols-[minmax(0,1fr)_5rem_4.5rem] gap-x-3 border-b border-rule px-2 pb-1.5">
                      <span>Name</span>
                      <span className="text-right">Entries</span>
                      <span />
                    </div>
                    <ul>
                      {items.map((c) => (
                        <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_5rem_4.5rem] items-center gap-x-3 border-b border-border px-2 py-1.5">
                          <span className="flex min-w-0 items-center gap-2.5 text-sm">
                            <CategorySwatch color={c.color} />
                            <span className="truncate">{c.name}</span>
                          </span>
                          <span className="figure text-right text-sm text-muted-foreground">{c.transaction_count ?? 0}</span>
                          <span className="flex justify-end">
                            <Button variant="ghost" size="icon" className="size-8" aria-label={`Edit ${c.name}`} onClick={() => setDialog({ open: true, category: c, type })}>
                              <PencilIcon />
                            </Button>
                            <Button variant="ghost" size="icon" className="size-8" aria-label={`Delete ${c.name}`} onClick={() => handleDelete(c)}>
                              <Trash2Icon />
                            </Button>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <CategoryDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        category={dialog.category}
        defaultType={dialog.type}
      />
    </>
  );
}
