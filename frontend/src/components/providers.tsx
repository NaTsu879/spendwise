"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { useState } from "react";
import { Toaster } from "sonner";

import { WakeUpBanner } from "@/components/wake-up-banner";
import { AuthProvider } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Don't hammer the API on 4xx errors; do retry network blips and 5xx.
        retry: (failureCount, error) =>
          !(error instanceof ApiError && error.status < 500) && failureCount < 2,
      },
    },
  });
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(makeQueryClient);
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <WakeUpBanner />
          {children}
          <Toaster
            closeButton
            position="top-center"
            toastOptions={{
              style: {
                borderRadius: 2,
                background: "var(--popover)",
                color: "var(--popover-foreground)",
                border: "1px solid var(--rule)",
                fontFamily: "var(--font-sans)",
              },
            }}
          />
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
