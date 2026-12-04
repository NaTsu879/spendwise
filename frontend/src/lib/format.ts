/** Formatting helpers. Amounts arrive as decimal strings; we only convert to numbers for display. */

const grouped = (fractionDigits: number) =>
  new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });

/**
 * "52340.5" -> "৳52,340.50", "12000.00" -> "৳12,000", "-500" -> "-৳500".
 * Uses South Asian digit grouping (৳1,25,000) like most Bangladeshi apps and banks.
 */
export function formatBDT(value: string | number, options: { decimals?: "auto" | "always" } = {}): string {
  const n = typeof value === "number" ? value : Number.parseFloat(value);
  if (!Number.isFinite(n)) return "৳0";
  const abs = Math.abs(n);
  const hasFraction = Math.round(abs * 100) % 100 !== 0;
  const digits = options.decimals === "always" || hasFraction ? 2 : 0;
  return `${n < 0 ? "-" : ""}৳${grouped(digits).format(abs)}`;
}

/**
 * Ledger figure without the currency sign, always two decimals: "2050" -> "2,050.00".
 * Columns say "BDT" in their heading, the way a bank statement does.
 * With `signed`, credits get "+" and debits a true minus sign ("−2,050.00").
 */
export function formatAmount(value: string | number, options: { signed?: boolean } = {}): string {
  const n = typeof value === "number" ? value : Number.parseFloat(value);
  const safe = Number.isFinite(n) ? n : 0;
  const body = grouped(2).format(Math.abs(safe));
  if (options.signed) return `${safe < 0 ? "−" : "+"}${body}`;
  return safe < 0 ? `−${body}` : body;
}

/** Short labels for chart axes: ৳850, ৳12k, ৳1.2L (lakh), ৳3Cr (crore). */
export function formatCompactBDT(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  const trim = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ""));
  if (abs >= 1e7) return `${sign}৳${trim(abs / 1e7)}Cr`;
  if (abs >= 1e5) return `${sign}৳${trim(abs / 1e5)}L`;
  if (abs >= 1e3) return `${sign}৳${trim(abs / 1e3)}k`;
  return `${sign}৳${trim(abs)}`;
}

export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${value.toFixed(1).replace(/\.0$/, "")}%`;
}

export type BudgetLevel = "ok" | "warning" | "over";

/** Green under 75%, amber 75–100%, red when over the limit. */
export function budgetLevel(percent: number | null | undefined): BudgetLevel {
  const p = percent ?? 0;
  if (p > 100) return "over";
  if (p >= 75) return "warning";
  return "ok";
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Built by hand rather than with toLocaleDateString, whose punctuation differs between browsers and Node.
export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "Today", "Yesterday", or "Wed, 3 Dec" (with the year if it isn't this year). */
export function formatDayHeading(iso: string, today: Date = new Date()): string {
  const date = parseISODate(iso);
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (iso === toISODate(today)) return "Today";
  if (iso === toISODate(yesterday)) return "Yesterday";
  const label = `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTH_NAMES[date.getMonth()].slice(0, 3)}`;
  return date.getFullYear() === today.getFullYear() ? label : `${label} ${date.getFullYear()}`;
}
