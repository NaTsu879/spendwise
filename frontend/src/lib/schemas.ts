/**
 * Zod schemas for every form. The server validates the same rules again (DRF serializers);
 * these give instant feedback and keep obviously bad requests off the network.
 */
import { z } from "zod";

const email = z.string().trim().min(1, "Email is required.").email("Enter a valid email address.");

/** Money stays a string so it's never rounded by floating point: "250", "250.5", "250.50". */
export const money = z
  .string()
  .trim()
  .min(1, "Amount is required.")
  .regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter an amount like 250 or 250.50.")
  .refine((value) => Number(value) > 0, "Amount must be greater than zero.");

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date.")
  .refine((value) => !Number.isNaN(new Date(value).getTime()), "Pick a valid date.");

const newPassword = z
  .string()
  .min(8, "Use at least 8 characters.")
  .refine((value) => !/^\d+$/.test(value), "The password can't be only numbers.");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required."),
});

export const registerSchema = z
  .object({
    name: z.string().trim().min(1, "Your name is required.").max(150),
    email,
    password: newPassword,
    confirm: z.string(),
  })
  .refine((data) => data.password === data.confirm, { path: ["confirm"], message: "Passwords don't match." });

export const entryType = z.enum(["income", "expense"]);

export const transactionSchema = z.object({
  type: entryType,
  category_id: z.string().min(1, "Choose a category."),
  amount: money,
  date: isoDate,
  note: z.string().trim().max(255, "Keep the note under 255 characters."),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(50, "Keep it under 50 characters."),
  type: entryType,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour."),
  icon: z.string().trim().min(1, "Pick an emoji.").max(16),
});

export const budgetSchema = z.object({
  category_id: z.string().min(1, "Choose a category."),
  amount: money,
});

export const profileSchema = z.object({
  name: z.string().trim().min(1, "Your name is required.").max(150),
});

export const passwordSchema = z
  .object({
    old_password: z.string().min(1, "Enter your current password."),
    new_password: newPassword,
    confirm: z.string(),
  })
  .refine((data) => data.new_password === data.confirm, { path: ["confirm"], message: "Passwords don't match." });

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type TransactionValues = z.infer<typeof transactionSchema>;
export type CategoryValues = z.infer<typeof categorySchema>;
export type BudgetValues = z.infer<typeof budgetSchema>;
export type ProfileValues = z.infer<typeof profileSchema>;
export type PasswordValues = z.infer<typeof passwordSchema>;
