"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/misc";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Overview" },
  { href: "/transactions", label: "Transactions" },
  { href: "/budgets", label: "Budgets" },
  { href: "/categories", label: "Categories" },
  { href: "/settings", label: "Settings" },
];

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-baseline gap-1.5", className)}>
      <span className="font-serif text-[1.65rem] leading-none font-semibold tracking-tight">SpendWise</span>
      <span className="eyebrow hidden sm:inline">Personal ledger</span>
    </span>
  );
}

/** The heavy double rule under the masthead. */
export function MastheadRule() {
  return <div aria-hidden className="h-[5px] border-y border-rule" />;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { status, user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [status, router, pathname]);

  if (status !== "authenticated") {
    return (
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-px w-full" />
        <Skeleton className="h-24" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto w-full max-w-6xl px-4 pt-5 sm:px-6">
        <div className="flex items-end justify-between gap-4 pb-3">
          <Link href="/dashboard" aria-label="SpendWise overview">
            <Logo />
          </Link>
          <div className="flex items-center gap-1 text-sm">
            <span className="mr-2 hidden text-muted-foreground lg:inline">{user?.name}</span>
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={logout}>
              Log out
            </Button>
          </div>
        </div>
        <MastheadRule />
        <nav aria-label="Main" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <ul className="flex gap-6 border-b border-border text-sm whitespace-nowrap">
            {NAV.map(({ href, label }) => {
              const active = pathname.startsWith(href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "-mb-px inline-block border-b-2 border-transparent py-2.5 text-muted-foreground transition-colors hover:text-foreground",
                      active && "border-foreground font-medium text-foreground",
                    )}
                  >
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 pb-16 sm:px-6">{children}</main>

      <footer className="mx-auto w-full max-w-6xl px-4 pb-6 sm:px-6">
        <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          <span>All amounts in Bangladeshi taka (BDT).</span>
          <span>{user?.email}</span>
        </div>
      </footer>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h1 className="font-serif text-4xl leading-none font-medium tracking-tight">{title}</h1>
        {description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
