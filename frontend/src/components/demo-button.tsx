"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button, type ButtonProps } from "@/components/ui/button";
import { DEMO_CREDENTIALS, useAuth } from "@/hooks/useAuth";

/** Logs straight into the demo account. */
export function DemoButton({ children = "Try the demo", ...props }: ButtonProps) {
  const { login } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function start() {
    setBusy(true);
    try {
      await login(DEMO_CREDENTIALS.email, DEMO_CREDENTIALS.password);
      router.push("/dashboard");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't open the demo. Please try again.");
      setBusy(false);
    }
  }

  return (
    <Button onClick={start} disabled={busy} {...props}>
      {busy ? "Opening the demo…" : children}
    </Button>
  );
}
