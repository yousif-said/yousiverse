"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import type { MediaType } from "@/lib/media";
import { useTRPC } from "@/trpc/client";

export type Suggested = {
  type: MediaType;
  providerId: string;
  title: string;
  releaseYear: number | null;
  posterUrl: string | null;
  backdropUrl?: string | null;
};

export function HideSuggestion({ title }: { title: Suggested }) {
  const trpc = useTRPC();
  const router = useRouter();
  const hide = useMutation(trpc.recommendations.hide.mutationOptions());
  const restore = useMutation(trpc.recommendations.restore.mutationOptions());
  const name = <cite>{title.title}</cite>;
  const { type, providerId } = title;

  async function putBack() {
    try {
      await restore.mutateAsync({ type, providerId });
      router.refresh();
    } catch {
      toast(<>{name} could not be put back. Check your connection and try again.</>, {
        failed: true,
      });
    }
  }

  async function hideIt() {
    try {
      await hide.mutateAsync({
        type,
        providerId,
        title: title.title,
        releaseYear: title.releaseYear,
        posterUrl: title.posterUrl,
        backdropUrl: title.backdropUrl ?? null,
      });
    } catch {
      toast(<>{name} could not be hidden. Check your connection and try again.</>, {
        failed: true,
      });
      return;
    }
    router.refresh();
    toast(<>{name} will not be suggested again</>, {
      action: { label: "Undo", run: putBack },
    });
  }

  return (
    <button
      type="button"
      className="card__menu card__menu--hide"
      aria-label={`Don't suggest ${title.title}`}
      title="Don't suggest this"
      disabled={hide.isPending}
      onClick={hideIt}
    >
      <Icon name="x" size="sm" />
    </button>
  );
}

export function RestoreSuggestion({ title }: { title: Suggested }) {
  const trpc = useTRPC();
  const router = useRouter();
  const restore = useMutation(trpc.recommendations.restore.mutationOptions());

  async function putBack() {
    try {
      await restore.mutateAsync({ type: title.type, providerId: title.providerId });
      router.refresh();
    } catch {
      toast(
        <>
          <cite>{title.title}</cite> could not be restored. Check your connection and try again.
        </>,
        { failed: true },
      );
    }
  }

  return (
    <button
      type="button"
      className="btn btn--soft btn--sm"
      disabled={restore.isPending}
      onClick={putBack}
    >
      Restore
    </button>
  );
}
