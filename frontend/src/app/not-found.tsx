import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="eyebrow">Error 404</p>
      <p className="font-serif text-5xl font-medium">No such page.</p>
      <p className="text-muted-foreground">The address may be mistyped, or the page has moved.</p>
      <Button asChild className="mt-2">
        <Link href="/">Back to the start</Link>
      </Button>
    </div>
  );
}
