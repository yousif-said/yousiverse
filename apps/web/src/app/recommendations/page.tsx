import { isEra } from "@yousiverse/api/words";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  AllSuggestions,
  BecauseRows,
  BecauseRowsPlaceholder,
  forYouPath,
  type Part,
} from "@/components/find/because-rows";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { pageFrom } from "@/components/ui/pager";
import { isMediaType } from "@/lib/media";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "For you" };

const TITLE_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const MAX_PAGES = 20;

const partFrom = (value: string | string[] | undefined): Part | undefined =>
  typeof value === "string" && (value === "picks" || value === "across" || TITLE_ID.test(value))
    ? value
    : undefined;

export default async function RecommendationsPage({ searchParams }: PageProps<"/recommendations">) {
  const params = await searchParams;
  const type = isMediaType(params.type) ? params.type : undefined;
  const genre = typeof params.genre === "string" ? params.genre : undefined;
  const era = isEra(params.era) ? params.era : undefined;
  const filters = { type, genre, era };
  const show = partFrom(params.show);
  const page = pageFrom(params.page, MAX_PAGES);
  await requireSession(forYouPath(filters, show, page));

  return (
    <div className="page">
      {show && <Crumb href={forYouPath(filters)}>For you</Crumb>}
      {!show && (
        <PageHeader
          title="For you"
          lede="Based on your ratings"
          actions={
            <Link className="btn btn--soft" href="/recommendations/hidden">
              Hidden suggestions
            </Link>
          }
        />
      )}
      <Suspense
        key={`${type}-${genre}-${era}-${show}-${page}`}
        fallback={<BecauseRowsPlaceholder />}
      >
        {show ? (
          <AllSuggestions filters={filters} show={show} page={page} />
        ) : (
          <BecauseRows {...filters} />
        )}
      </Suspense>
    </div>
  );
}
