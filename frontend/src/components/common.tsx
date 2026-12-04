"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { currentMonth, formatMonth, shiftMonth } from "@/lib/month";
import { cn } from "@/lib/utils";

export function MonthPicker({ value, onChange }: { value: string; onChange: (month: string) => void }) {
  const isCurrent = value === currentMonth();
  return (
    <div className="flex h-9 items-center rounded-sm border border-foreground/25">
      <Button
        variant="ghost"
        size="icon"
        className="h-full w-8 rounded-none"
        onClick={() => onChange(shiftMonth(value, -1))}
        aria-label="Previous month"
      >
        <ChevronLeftIcon />
      </Button>
      <span className="min-w-32 border-x border-foreground/15 px-2 text-center text-sm font-medium" aria-live="polite">
        {formatMonth(value)}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="h-full w-8 rounded-none"
        onClick={() => onChange(shiftMonth(value, 1))}
        disabled={isCurrent}
        aria-label="Next month"
      >
        <ChevronRightIcon />
      </Button>
    </div>
  );
}

/** What an empty page or section says: an italic serif line, like a blank page in an account book. */
export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-start gap-3 border-y border-dashed border-foreground/20 py-8", className)}>
      <div>
        <p className="font-serif text-lg italic">{title}</p>
        {description && <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** A small square of the category's colour: the only place colour marks a category. */
export function CategorySwatch({ color, className }: { color: string; className?: string }) {
  return <span aria-hidden className={cn("inline-block size-2.5 shrink-0", className)} style={{ backgroundColor: color }} />;
}

export function ErrorMessage({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="mb-4 flex flex-wrap items-center justify-between gap-3 border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-sm"
    >
      <span>{error instanceof Error ? error.message : "Couldn't load this. Check your connection."}</span>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
