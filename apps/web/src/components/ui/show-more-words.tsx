"use client";

import { useLinkStatus } from "next/link";

export function ShowMoreWords() {
  const { pending } = useLinkStatus();
  return pending ? "Loading…" : "Show more";
}
