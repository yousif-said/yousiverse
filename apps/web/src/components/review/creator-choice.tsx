"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import type { CreatorKind } from "@/lib/creators";
import { useTRPC } from "@/trpc/client";

type Props = { kind: CreatorKind; id: string; name: string };

function useChoice({ kind, id, name }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const feature = useMutation(trpc.creators.feature.mutationOptions());
  const unfeature = useMutation(trpc.creators.unfeature.mutationOptions());

  async function change(to: "added" | "removed", undo?: () => void) {
    try {
      await (to === "added" ? feature : unfeature).mutateAsync({ kind, id });
    } catch (error) {
      console.error("Changing the creators on the Youniverses page failed.", error);
      toast("Something went wrong. Try again.", { failed: true });
      return;
    }
    toast(`${name} ${to}`, undo && { action: { label: "Undo", run: undo } });
    router.refresh();
  }

  return { change, busy: feature.isPending || unfeature.isPending };
}

export function AddCreatorButton(props: Props) {
  const { change, busy } = useChoice(props);
  return (
    <button
      type="button"
      className="btn btn--soft btn--sm"
      disabled={busy}
      aria-label={`Add ${props.name}`}
      onClick={() => change("added")}
    >
      <Icon name="plus" size="sm" />
      Add
    </button>
  );
}

export function RemoveCreatorButton(props: Props) {
  const { change, busy } = useChoice(props);
  return (
    <button
      type="button"
      className="iconbtn iconbtn--sm"
      disabled={busy}
      aria-label={`Remove ${props.name}`}
      onClick={() => change("removed", () => change("added"))}
    >
      <Icon name="x" size="sm" />
    </button>
  );
}

/** On a creator's own page: whether they are on the Youniverses page, changed with a press. */
export function CreatorToggle({ featured, ...props }: Props & { featured: boolean }) {
  const { change, busy } = useChoice(props);
  return (
    <button
      type="button"
      className="btn btn--soft btn--sm"
      data-held={featured || undefined}
      aria-pressed={featured}
      disabled={busy}
      title={featured ? "Press to remove" : undefined}
      onClick={() => (featured ? change("removed", () => change("added")) : change("added"))}
    >
      <Icon name={featured ? "check" : "plus"} size="sm" />
      {featured ? "On the Youniverses page" : "Add to Youniverses"}
    </button>
  );
}
