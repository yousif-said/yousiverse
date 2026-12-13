import type { Metadata } from "next";
import Link from "next/link";
import { Notice } from "@/components/states/notice";

export const metadata: Metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <Notice title="Nothing here" text="This page doesn't exist or is private">
      <Link className="btn btn--primary" href="/">
        Back to Home
      </Link>
    </Notice>
  );
}
