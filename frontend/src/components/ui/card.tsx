import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A ruled section, the way a printed statement separates its parts: a dark rule on top and a
 * serif heading, with no box or shadow around it. Pass `boxed` for a bordered slip (forms on the auth pages).
 */
function Card({ className, boxed, ...props }: React.ComponentProps<"section"> & { boxed?: boolean }) {
  return (
    <section
      data-slot="card"
      className={cn(
        "flex flex-col gap-4 text-card-foreground",
        boxed ? "rounded-sm border border-foreground/15 bg-card p-6" : "border-t border-rule pt-3",
        className,
      )}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-header" className={cn("flex items-baseline justify-between gap-3", className)} {...props} />;
}

function CardTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return <h2 data-slot="card-title" className={cn("font-serif text-xl leading-tight font-medium", className)} {...props} />;
}

function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="card-description" className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={className} {...props} />;
}

export { Card, CardContent, CardDescription, CardHeader, CardTitle };
