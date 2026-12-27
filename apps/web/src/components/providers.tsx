"use client";

import { ThemeProvider } from "next-themes";
import { ThemeColor } from "@/components/shell/theme-color";
import { TRPCReactProvider } from "@/trpc/client";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      disableTransitionOnChange
    >
      <ThemeColor />
      <TRPCReactProvider>{children}</TRPCReactProvider>
    </ThemeProvider>
  );
}
