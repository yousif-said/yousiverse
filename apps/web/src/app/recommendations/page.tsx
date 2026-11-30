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
      <PageHeader
        title="For you"
        lede="Picked from what you rated 7 or higher. Each suggestion appears once."
      />
      <Suspense fallback={<BecauseRowsPlaceholder />}>
        <BecauseRows />
      </Suspense>
    </div>
  );
}
