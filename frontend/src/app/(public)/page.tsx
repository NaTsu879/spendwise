import Link from "next/link";

import { DemoButton } from "@/components/demo-button";
import { Button } from "@/components/ui/button";

const FEATURES = [
  { title: "Every taka, written down", text: "Record income and expenses with a category, a date and a note. It takes a few seconds." },
  { title: "A limit for each category", text: "Set monthly budgets. The bar turns ochre at 75% and red once you're over." },
  { title: "A statement every month", text: "Money in, money out, what you kept, and where the rest went, by category." },
  { title: "Six months at a glance", text: "Compare income against expenses month by month to see which way you're heading." },
  { title: "Export when you need it", text: "Download any date range as a CSV for Excel, Google Sheets or your accountant." },
  { title: "Yours alone", text: "Each account only ever sees its own entries. Works on a phone, in light or dark." },
];

// A static excerpt of a statement, so visitors see what the app looks like before trying it.
const SAMPLE = [
  { date: "01 Dec", text: "Salary", category: "Salary", amount: "+85,000.00", income: true },
  { date: "01 Dec", text: "House rent", category: "Rent", amount: "−22,000.00" },
  { date: "02 Dec", text: "Foodpanda order", category: "Food", amount: "−360.00" },
  { date: "03 Dec", text: "Mobile recharge", category: "Bills", amount: "−350.00" },
  { date: "04 Dec", text: "Groceries, Shwapno", category: "Food", amount: "−2,050.00" },
  { date: "04 Dec", text: "Bus", category: "Transport", amount: "−60.00" },
];

export default function LandingPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      <section className="grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
        <div>
          <p className="eyebrow mb-4">Personal finance · Bangladeshi taka</p>
          <h1 className="font-serif text-5xl leading-[1.02] font-medium tracking-tight text-balance sm:text-6xl">
            Keep an honest ledger of your money.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">
            SpendWise records what comes in and what goes out, holds you to the budgets you set, and gives you a plain statement at
            the end of every month.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <DemoButton size="lg" />
            <Button size="lg" variant="outline" asChild>
              <Link href="/register">Open an account</Link>
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            The demo account comes with six months of sample entries. No sign-up needed.
          </p>
        </div>

        <figure aria-label="Example statement" className="rounded-sm border border-foreground/15 bg-card p-5 sm:p-6">
          <div className="flex items-baseline justify-between border-b border-rule pb-2">
            <span className="font-serif text-xl font-medium">December 2026</span>
            <span className="eyebrow">Statement</span>
          </div>
          <dl className="grid grid-cols-3 border-b border-border py-3">
            {[
              ["In", "85,000.00", "text-income"],
              ["Out", "29,000.00", "text-expense"],
              ["Balance", "56,000.00", ""],
            ].map(([label, value, tone]) => (
              <div key={label}>
                <dt className="eyebrow">{label}</dt>
                <dd className={`figure mt-1 text-sm sm:text-base ${tone}`}>{value}</dd>
              </div>
            ))}
          </dl>
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="eyebrow text-left">
                <th className="py-1.5 font-medium">Date</th>
                <th className="py-1.5 font-medium">Description</th>
                <th className="py-1.5 text-right font-medium">BDT</th>
              </tr>
            </thead>
            <tbody>
              {SAMPLE.map((row, i) => (
                <tr key={i} className="border-t border-border">
                  <td className="figure py-2 pr-3 text-[13px] whitespace-nowrap text-muted-foreground">{row.date}</td>
                  <td className="py-2 pr-3">
                    {row.text}
                    <span className="ml-2 hidden text-xs text-muted-foreground sm:inline">{row.category}</span>
                  </td>
                  <td className={`figure py-2 text-right whitespace-nowrap ${row.income ? "text-income" : ""}`}>{row.amount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </figure>
      </section>

      <section className="border-t border-rule pt-4 pb-20">
        <h2 className="eyebrow mb-8">What it does</h2>
        <ol className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ title, text }, i) => (
            <li key={title} className="grid grid-cols-[2.25rem_1fr] gap-x-2">
              <span className="figure pt-1 text-sm text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h3 className="font-serif text-xl leading-snug font-medium">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
