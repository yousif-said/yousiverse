import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BecauseRows, BecauseRowsPlaceholder, forYouPath } from "@/components/find/because-rows";
import { PageHeader } from "@/components/ui/page-header";
import { isMediaType } from "@/lib/media";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "For you" };

export default async function RecommendationsPage({ searchParams }: PageProps<"/recommendations">) {
  const params = await searchParams;
  const type = isMediaType(params.type) ? params.type : undefined;
  const genre = typeof params.genre === "string" ? params.genre : undefined;
  await requireSession(forYouPath(type, genre));

  return (
    <div className="page">
      <PageHeader
        title="For you"
        lede="Recommended titles based on your ratings."
        actions={
          <Link className="btn btn--soft" href="/recommendations/hidden">
            Hidden titles
          </Link>
        }
      />
      <Suspense key={`${type}-${genre}`} fallback={<BecauseRowsPlaceholder />}>
        <BecauseRows type={type} genre={genre} />
      </Suspense>
    </div>
  );
}
