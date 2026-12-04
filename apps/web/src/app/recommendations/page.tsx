import type { Metadata } from "next";
import { Suspense } from "react";
import { BecauseRows, BecauseRowsPlaceholder } from "@/components/find/because-rows";
import { PageHeader } from "@/components/ui/page-header";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "For you" };

export default async function RecommendationsPage() {
  await requireSession("/recommendations");

  return (
    <div className="page">
      <PageHeader title="For you" lede="Recommended titles based on your ratings." />
      <Suspense fallback={<BecauseRowsPlaceholder />}>
        <BecauseRows />
      </Suspense>
    </div>
  );
}
