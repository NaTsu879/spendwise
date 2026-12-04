import * as React from "react";

import { budgetLevel } from "@/lib/format";
import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="skeleton" className={cn("animate-pulse rounded-sm bg-muted", className)} {...props} />;
}

const levelColors = {
  ok: "bg-foreground/70",
  warning: "bg-warning",
  over: "bg-expense",
} as const;

/** Thin budget bar: ink under 75%, ochre from 75% to 100%, red when over the limit. */
function BudgetBar({ percent, className, label }: { percent: number | null; className?: string; label: string }) {
  const level = budgetLevel(percent);
  const width = Math.min(Math.max(percent ?? 0, 0), 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent ?? 0)}
      data-level={level}
      className={cn("relative h-1.5 w-full bg-muted", className)}
    >
      <div className={cn("h-full transition-[width] duration-500", levelColors[level])} style={{ width: `${width}%` }} />
      {/* A tick at 75%, where the bar turns ochre. */}
      <span aria-hidden className="absolute top-[-2px] bottom-[-2px] left-3/4 w-px bg-foreground/25" />
    </div>
  );
}

function Badge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn("inline-flex items-center rounded-sm border px-1.5 py-0.5 text-[11px] font-medium tracking-wide uppercase", className)}
      {...props}
    />
  );
}

export { Badge, BudgetBar, Skeleton };
