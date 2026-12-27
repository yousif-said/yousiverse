"use client";

import { useTheme } from "next-themes";

const PAGE = { dark: "#0b0b0d", light: "#f3f2ee" };

/** The browser's own bars, in the color of the page they sit beside. */
export function ThemeColor() {
  const { resolvedTheme } = useTheme();
  if (!resolvedTheme) return null;
  return <meta name="theme-color" content={resolvedTheme === "light" ? PAGE.light : PAGE.dark} />;
}
