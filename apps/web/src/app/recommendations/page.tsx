import { isEra } from "@yousiverse/api/words";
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
  const era = isEra(params.era) ? params.era : undefined;
  await requireSession(forYouPath(type, genre, era));

  return (
    <div className="page">
      <PageHeader
        title="For you"
        lede="Based on your ratings"
        actions={
          <Link className="btn btn--soft" href="/recommendations/hidden">
            Hidden recommendations
          </Link>
        }
      />
      <Suspense key={`${type}-${genre}-${era}`} fallback={<BecauseRowsPlaceholder />}>
        <BecauseRows type={type} genre={genre} era={era} />
      </Suspense>
    </div>
  );
}
