"use client";

import { Loader2Icon } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * The API runs on a free tier that sleeps after 15 minutes. Ping the health endpoint on load and,
 * if it's slow to answer, explain the wait instead of showing a frozen page.
 */
const HEALTH_URL = process.env.NEXT_PUBLIC_API_HEALTH_URL || "/api/health/";
const SLOW_AFTER_MS = 1500;
const RETRY_EVERY_MS = 3000;
const GIVE_UP_AFTER_MS = 120_000;

export function WakeUpBanner() {
  const [state, setState] = useState<"checking" | "waking" | "ready" | "down">("checking");

  useEffect(() => {
    let cancelled = false;
    const started = Date.now();
    const slowTimer = setTimeout(() => !cancelled && setState((s) => (s === "checking" ? "waking" : s)), SLOW_AFTER_MS);
    // A cross-origin URL (the API directly) is pinged with no-cors: we can't read the body,
    // but the request only resolves once the server answers, which is all we need.
    const crossOrigin = /^https?:\/\//.test(HEALTH_URL) && !HEALTH_URL.startsWith(window.location.origin);

    async function ping() {
      try {
        const res = await fetch(HEALTH_URL, { cache: "no-store", ...(crossOrigin ? { mode: "no-cors" } : {}) });
        if (!crossOrigin && !res.ok) throw new Error(String(res.status));
        if (!cancelled) setState("ready");
      } catch {
        if (cancelled) return;
        if (Date.now() - started > GIVE_UP_AFTER_MS) return setState("down");
        setState("waking");
        setTimeout(ping, RETRY_EVERY_MS);
      }
    }
    ping();
    return () => {
      cancelled = true;
      clearTimeout(slowTimer);
    };
  }, []);

  if (state !== "waking" && state !== "down") return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-[60] flex items-center justify-center gap-2 border-b border-warning/40 bg-warning/10 px-4 py-2 text-center text-sm text-foreground"
    >
      {state === "waking" ? (
        <>
          <Loader2Icon className="size-4 animate-spin" />
          Waking up the server… The free hosting tier sleeps when idle, so this can take up to a minute.
        </>
      ) : (
        <>The server isn&apos;t responding right now. Please try again in a few minutes.</>
      )}
    </div>
  );
}
