import { describe, expect, it } from "vitest";

import { budgetSchema, categorySchema, money, passwordSchema, registerSchema, transactionSchema } from "./schemas";

const firstError = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.success ? undefined : result.error?.issues[0]?.message;

describe("money", () => {
  it.each(["250", "250.5", "250.50", "0.01", "9999999999.99"])("accepts %s", (value) => {
    expect(money.safeParse(value).success).toBe(true);
  });

  it.each([
    ["", "Amount is required."],
    ["0", "Amount must be greater than zero."],
    ["0.00", "Amount must be greater than zero."],
    ["-5", "Enter an amount like 250 or 250.50."],
    ["12.345", "Enter an amount like 250 or 250.50."],
    ["1,000", "Enter an amount like 250 or 250.50."],
    ["abc", "Enter an amount like 250 or 250.50."],
  ])("rejects %j", (value, message) => {
    expect(firstError(money.safeParse(value))).toBe(message);
  });

  it("keeps the value a string, so it is never rounded", () => {
    expect(money.parse(" 0.10 ")).toBe("0.10");
  });
});

describe("transactionSchema", () => {
  const valid = { type: "expense", category_id: "3", amount: "250", date: "2026-12-04", note: "" };

  it("accepts a valid transaction", () => {
    expect(transactionSchema.safeParse(valid).success).toBe(true);
  });

  it("requires a category and a date", () => {
    expect(firstError(transactionSchema.safeParse({ ...valid, category_id: "" }))).toBe("Choose a category.");
    expect(firstError(transactionSchema.safeParse({ ...valid, date: "" }))).toBe("Pick a date.");
  });

  it("limits note length", () => {
    expect(transactionSchema.safeParse({ ...valid, note: "x".repeat(256) }).success).toBe(false);
  });

  it("rejects unknown types", () => {
    expect(transactionSchema.safeParse({ ...valid, type: "loan" }).success).toBe(false);
  });
});

describe("registerSchema and passwordSchema", () => {
  const valid = { name: "Nadia", email: "nadia@example.com", password: "Str0ng-pass", confirm: "Str0ng-pass" };

  it("accepts a valid sign-up", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("checks the email, password strength and confirmation", () => {
    expect(firstError(registerSchema.safeParse({ ...valid, email: "nope" }))).toBe("Enter a valid email address.");
    expect(firstError(registerSchema.safeParse({ ...valid, password: "short", confirm: "short" }))).toBe(
      "Use at least 8 characters.",
    );
    expect(firstError(registerSchema.safeParse({ ...valid, password: "12345678", confirm: "12345678" }))).toBe(
      "The password can't be only numbers.",
    );
    const mismatch = registerSchema.safeParse({ ...valid, confirm: "different" });
    expect(mismatch.success).toBe(false);
    expect(mismatch.error?.issues[0].path).toEqual(["confirm"]);
  });

  it("validates a password change", () => {
    const ok = { old_password: "old", new_password: "N3w-password", confirm: "N3w-password" };
    expect(passwordSchema.safeParse(ok).success).toBe(true);
    expect(passwordSchema.safeParse({ ...ok, confirm: "x" }).success).toBe(false);
  });
});

describe("categorySchema and budgetSchema", () => {
  it("needs a hex colour and an icon", () => {
    const base = { name: "Pets", type: "expense", color: "#123abc", icon: "🐶" };
    expect(categorySchema.safeParse(base).success).toBe(true);
    expect(firstError(categorySchema.safeParse({ ...base, color: "red" }))).toBe("Pick a colour.");
    expect(firstError(categorySchema.safeParse({ ...base, icon: " " }))).toBe("Pick an emoji.");
  });

  it("validates budget amounts like transactions", () => {
    expect(budgetSchema.safeParse({ category_id: "1", amount: "12000" }).success).toBe(true);
    expect(budgetSchema.safeParse({ category_id: "1", amount: "0" }).success).toBe(false);
  });
});
