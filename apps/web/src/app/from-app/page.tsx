import type { Metadata } from "next";
import { FromApp } from "@/components/people/from-app";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function FromAppPage() {
  return <FromApp />;
}
