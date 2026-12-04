import Link from "next/link";

import { Logo, MastheadRule } from "@/components/app-shell";
import { ThemeToggle } from "@/components/theme-toggle";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto w-full max-w-6xl px-4 pt-5 sm:px-6">
        <div className="flex items-end justify-between gap-4 pb-3">
          <Link href="/" aria-label="SpendWise home">
            <Logo />
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Link href="/login" className="px-2 text-sm font-medium hover:underline hover:underline-offset-4">
              Log in
            </Link>
          </div>
        </div>
        <MastheadRule />
      </header>
      <main className="flex flex-1 flex-col">{children}</main>
      <footer className="mx-auto w-full max-w-6xl px-4 pb-6 sm:px-6">
        <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          <span>SpendWise, a personal ledger in Bangladeshi taka.</span>
          <span>Built with Next.js and Django REST Framework.</span>
        </div>
      </footer>
    </div>
  );
}
