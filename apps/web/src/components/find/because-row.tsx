"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Thumb } from "@/components/media/artwork";
import { Score } from "@/components/media/score";
import { useFolded } from "@/components/ui/folded";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { type MediaType, mediaPath } from "@/lib/media";
import { useTRPC } from "@/trpc/client";

type Props = {
  seed: {
    mediaId: string;
    type: MediaType;
    providerId: string;
    title: string;
    rating: number;
    author: string | null;
    posterUrl: string | null;
    backdropUrl: string | null;
    artHue: number | null;
    artSaturation: number | null;
    posterAspect: number | null;
  };
  /** Where the whole row is, when there is more of it than fits here. */
  allHref?: string;
  children: React.ReactNode;
};

export function BecauseRow({ seed, allHref, children }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const { folded, toggle } = useFolded(`because:${seed.mediaId}`);
  const [hidden, setHidden] = useState(false);
  const hideSeed = useMutation(trpc.recommendations.hideSeed.mutationOptions());
  const restoreSeed = useMutation(trpc.recommendations.restoreSeed.mutationOptions());

  async function putBack() {
    try {
      await restoreSeed.mutateAsync({ mediaId: seed.mediaId });
      setHidden(false);
      router.refresh();
    } catch {
      toast("Couldn't put this row back. Try again.", { failed: true });
    }
  }

  async function onHideRow() {
    setHidden(true);
    try {
      await hideSeed.mutateAsync({ mediaId: seed.mediaId });
      toast(
        <>
          Hid suggestions based on <cite>{seed.title}</cite>
        </>,
        { action: { label: "Undo", run: putBack } },
      );
      router.refresh();
    } catch {
      setHidden(false);
      toast("Couldn't hide this row. Try again.", { failed: true });
    }
  }

  if (hidden) return null;

  const headingId = `because-${seed.type}-${seed.providerId}`;
  const labelId = `${headingId}-label`;

  return (
    <section className="section fy-row" aria-labelledby={`${labelId} ${headingId}`}>
      <div className="fy-row__head">
        <div className="fy-row__title">
          <Thumb title={seed} decorative />
          <div className="min-w-0">
            <span className="label block" id={labelId}>
              {seed.author ? `More by ${seed.author}` : "Because you rated"}
            </span>
            <h2 className="d3" id={headingId}>
              <Link href={mediaPath(seed.type, seed.providerId)}>{seed.title}</Link>
            </h2>
          </div>
          <Score value={seed.rating} />
        </div>
        <div className="fy-row__actions">
          {allHref && (
            <Link className="sh__more" href={allHref} aria-label={`See all from ${seed.title}`}>
              See all
              <Icon name="arrow-r" size="sm" />
            </Link>
          )}
          <button
            type="button"
            className="btn btn--soft btn--sm"
            aria-expanded={!folded}
            aria-label={
              folded ? `Expand ${seed.title} suggestions` : `Collapse ${seed.title} suggestions`
            }
            onClick={toggle}
          >
            <Icon name={folded ? "chev-r" : "chev-d"} size="sm" />
            {folded ? "Show" : "Collapse"}
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            aria-label={`Hide row of suggestions based on ${seed.title}`}
            title="Hide this row"
            disabled={hideSeed.isPending}
            onClick={onHideRow}
          >
            <Icon name="x" size="sm" />
            Hide row
          </button>
        </div>
      </div>
      {!folded && <div className="fy-row__body">{children}</div>}
    </section>
  );
}
