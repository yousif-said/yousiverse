"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { beforeFirstSave } from "@/components/ui/first-save";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { STATUS_ICONS, statusLabel } from "@/lib/library";
import type { MediaType } from "@/lib/media";
import { useTRPC } from "@/trpc/client";

type Props = { type: MediaType; providerId: string; title: string };

/**
 * Puts a title on the person's want list by its provider's id: for a row that lists a title
 * the app may not hold yet, which is stored only now that someone wants it.
 */
export function WantFound({ type, providerId, title }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const want = useMutation(
    trpc.library.wantFound.mutationOptions({
      onSuccess: () => {
        toast(
          <>
            <cite>{title}</cite>: {statusLabel("want", type).toLowerCase()}
          </>,
        );
        queryClient.invalidateQueries(trpc.library.pathFilter());
        router.refresh();
      },
    }),
  );

  // Once saved it looks like any title already wanted, until the refreshed page says so itself.
  if (want.isSuccess) {
    return (
      <span className="chip" title="In your library">
        <Icon name={STATUS_ICONS.want} size="sm" />
        {statusLabel("want", type)}
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        className="btn btn--sm btn--soft"
        aria-label={`${statusLabel("want", type)}: ${title}`}
        aria-pressed={want.isPending}
        disabled={want.isPending}
        onClick={async () => {
          if (await beforeFirstSave()) want.mutate({ type, providerId });
        }}
      >
        <Icon name={want.isPending ? "check" : "plus"} size="sm" />
        {statusLabel("want", type)}
      </button>
      {want.isError && (
        <span role="alert" className="error">
          That did not save. Try again.
        </span>
      )}
    </>
  );
}
