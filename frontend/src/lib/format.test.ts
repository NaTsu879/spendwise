import { describe, expect, it } from "vitest";

import { budgetLevel, formatAmount, formatBDT, formatCompactBDT, formatDayHeading, formatPercent } from "./format";
import { currentMonth, formatMonth, isValidMonth, monthRange, shiftMonth } from "./month";

describe("formatBDT", () => {
  it("adds the taka sign and South Asian grouping", () => {
    expect(formatBDT("52340.50")).toBe("৳52,340.50");
    expect(formatBDT("1234567.00")).toBe("৳12,34,567");
  });

  it("drops .00 but keeps real paisa", () => {
    expect(formatBDT("12000.00")).toBe("৳12,000");
    expect(formatBDT("0.30")).toBe("৳0.30");
    expect(formatBDT("12000", { decimals: "always" })).toBe("৳12,000.00");
  });

  it("handles negatives, numbers and junk", () => {
    expect(formatBDT("-500.00")).toBe("-৳500");
    expect(formatBDT(85000)).toBe("৳85,000");
    expect(formatBDT("abc")).toBe("৳0");
  });
});

describe("formatAmount", () => {
  it("always shows two decimals with South Asian grouping and no currency sign", () => {
    expect(formatAmount("2050")).toBe("2,050.00");
    expect(formatAmount(125000.5)).toBe("1,25,000.50");
    expect(formatAmount("not a number")).toBe("0.00");
  });

  it("uses a true minus sign, and + for credits when signed", () => {
    expect(formatAmount(-60)).toBe("−60.00");
    expect(formatAmount(60, { signed: true })).toBe("+60.00");
    expect(formatAmount(-60, { signed: true })).toBe("−60.00");
  });
});

describe("formatCompactBDT", () => {
  it.each([
    [850, "৳850"],
    [12000, "৳12k"],
    [12500, "৳12.5k"],
    [120000, "৳1.2L"],
    [30000000, "৳3Cr"],
    [-2000, "-৳2k"],
  ])("%d -> %s", (value, expected) => {
    expect(formatCompactBDT(value)).toBe(expected);
  });
});

describe("formatPercent and budgetLevel", () => {
  it("formats percentages", () => {
    expect(formatPercent(38.4)).toBe("38.4%");
    expect(formatPercent(50)).toBe("50%");
    expect(formatPercent(null)).toBe("—");
  });

  it("uses green under 75%, amber 75-100%, red above 100%", () => {
    expect(budgetLevel(74.9)).toBe("ok");
    expect(budgetLevel(75)).toBe("warning");
    expect(budgetLevel(100)).toBe("warning");
    expect(budgetLevel(100.1)).toBe("over");
    expect(budgetLevel(null)).toBe("ok");
  });
});

describe("dates and months", () => {
  const today = new Date(2026, 11, 4); // 4 Dec 2026

  it("labels days relative to today", () => {
    expect(formatDayHeading("2026-12-04", today)).toBe("Today");
    expect(formatDayHeading("2026-12-03", today)).toBe("Yesterday");
    expect(formatDayHeading("2026-12-01", today)).toBe("Tue, 1 Dec");
    expect(formatDayHeading("2025-12-01", today)).toBe("Mon, 1 Dec 2025");
  });

  it("does month arithmetic across years", () => {
    expect(currentMonth(today)).toBe("2026-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(monthRange("2026-02")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(monthRange("2028-02").to).toBe("2028-02-29");
    expect(formatMonth("2026-12")).toBe("December 2026");
    expect(formatMonth("2026-01", "short")).toBe("Jan");
    expect(isValidMonth("2026-13")).toBe(false);
    expect(isValidMonth("2026-09")).toBe(true);
  });
});
