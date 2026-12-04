import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { Category, Transaction } from "@/lib/types";

import { TransactionForm } from "./transaction-form";
import { groupByDay } from "./transaction-list";

const categories: Category[] = [
  { id: 1, name: "Food", type: "expense", color: "#f97316", icon: "🍔" },
  { id: 2, name: "Transport", type: "expense", color: "#0ea5e9", icon: "🛺" },
  { id: 3, name: "Salary", type: "income", color: "#22c55e", icon: "💼" },
];

describe("TransactionForm", () => {
  it("shows validation errors instead of submitting", async () => {
    const onSubmit = vi.fn();
    render(<TransactionForm categories={categories} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText("Amount (৳)"), "12.345");
    await userEvent.click(screen.getByRole("button", { name: "Add transaction" }));

    expect(await screen.findByText("Enter an amount like 250 or 250.50.")).toBeInTheDocument();
    expect(screen.getByText("Choose a category.")).toBeInTheDocument();
    expect(screen.getByLabelText("Amount (৳)")).toHaveAttribute("aria-invalid", "true");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("only offers categories of the selected type", async () => {
    render(<TransactionForm categories={categories} onSubmit={vi.fn()} />);
    const select = screen.getByLabelText("Category");
    expect(select).toHaveTextContent("Food");
    expect(select).not.toHaveTextContent("Salary");

    await userEvent.click(screen.getByRole("radio", { name: "income" }));
    expect(select).toHaveTextContent("Salary");
    expect(select).not.toHaveTextContent("Food");
  });

  it("submits valid values with the amount kept as a string", async () => {
    const onSubmit = vi.fn();
    render(<TransactionForm categories={categories} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText("Amount (৳)"), "0.10");
    await userEvent.selectOptions(screen.getByLabelText("Category"), "2");
    await userEvent.type(screen.getByLabelText("Note"), "Rickshaw");
    await userEvent.click(screen.getByRole("button", { name: "Add transaction" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ type: "expense", category_id: "2", amount: "0.10", note: "Rickshaw" });
  });

  it("prefills an existing transaction for editing", () => {
    const txn: Transaction = {
      id: 9,
      type: "income",
      amount: "85000.00",
      category: categories[2],
      date: "2026-12-01",
      note: "Salary",
      created_at: "",
    };
    render(<TransactionForm categories={categories} transaction={txn} onSubmit={vi.fn()} />);
    expect(screen.getByLabelText("Amount (৳)")).toHaveValue("85000");
    expect(screen.getByLabelText("Category")).toHaveValue("3");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
  });
});

describe("groupByDay", () => {
  it("groups by date and sums the day's net in paisa", () => {
    const make = (id: number, date: string, type: "income" | "expense", amount: string): Transaction => ({
      id,
      type,
      amount,
      date,
      note: "",
      category: categories[0],
      created_at: "",
    });
    const groups = groupByDay([
      make(1, "2026-12-04", "expense", "0.10"),
      make(2, "2026-12-04", "expense", "0.20"),
      make(3, "2026-12-03", "income", "100.00"),
    ]);
    expect(groups.map((g) => [g.date, g.items.length, g.netPaisa])).toEqual([
      ["2026-12-04", 2, -30],
      ["2026-12-03", 1, 10000],
    ]);
  });
});
