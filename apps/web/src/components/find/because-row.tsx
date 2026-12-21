"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Thumb } from "@/components/media/artwork";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { formatRating } from "@/lib/format";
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
  children: React.ReactNode;
};

export function BecauseRow({ seed, children }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [hidden, setHidden] = useState(false);
  const hideSeed = useMutation(trpc.recommendations.hideSeed.mutationOptions());
  const restoreSeed = useMutation(trpc.recommendations.restoreSeed.mutationOptions());

  async function onHideRow() {
    setHidden(true);
    try {
      await hideSeed.mutateAsync({ mediaId: seed.mediaId });
      toast(
        <>
          Hid suggestions based on <cite>{seed.title}</cite>
        </>,
        {
          action: {
            label: "Undo",
            run: async () => {
              await restoreSeed.mutateAsync({ mediaId: seed.mediaId });
              setHidden(false);
              router.refresh();
            },
          },
        },
      );
      router.refresh();
    } catch {
      setHidden(false);
      toast("Could not hide this row", { failed: true });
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
              <Link href={mediaPath(seed.type, seed.providerId)}>{seed.title}</Link>{" "}
              <span className="dimmer">{formatRating(seed.rating)}</span>
            </h2>
          </div>
        </div>
        <div className="fy-row__actions">
          <button
            type="button"
            className="btn btn--soft btn--sm"
            aria-expanded={!collapsed}
            aria-label={
              collapsed ? `Expand ${seed.title} suggestions` : `Collapse ${seed.title} suggestions`
            }
            onClick={() => setCollapsed((prev) => !prev)}
          >
            <Icon name={collapsed ? "chev-r" : "chev-d"} size="sm" />
            {collapsed ? "Show" : "Collapse"}
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            aria-label={`Hide all suggestions based on ${seed.title}`}
            title="Hide this row"
            disabled={hideSeed.isPending}
            onClick={onHideRow}
          >
            <Icon name="x" size="sm" />
            Hide row
          </button>
        </div>
      </div>
      {!collapsed && <div className="fy-row__body">{children}</div>}
    </section>
  );
}
