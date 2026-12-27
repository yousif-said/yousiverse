"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { confirmAction } from "@/components/ui/confirm";
import { toast } from "@/components/ui/toast";
import { clubPath } from "@/lib/clubs";
import { useTRPC } from "@/trpc/client";

type Props =
  | { kind: "discussion"; id: string; clubId: string }
  | { kind: "reply"; id: string; author: string | null };

export function DeletePostButton(props: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const removeDiscussion = useMutation(trpc.discussions.remove.mutationOptions());
  const removeReply = useMutation(trpc.discussions.removeReply.mutationOptions());

  async function remove() {
    const title =
      props.kind === "discussion"
        ? "Delete this discussion and all its replies?"
        : "Delete this reply?";
    if (!(await confirmAction({ title, body: "This can't be undone.", confirm: "Delete" }))) {
      return;
    }
    try {
      if (props.kind === "discussion") {
        await removeDiscussion.mutateAsync({ id: props.id });
        router.push(clubPath(props.clubId));
      } else {
        await removeReply.mutateAsync({ id: props.id });
      }
      toast(props.kind === "discussion" ? "Discussion deleted" : "Reply deleted");
      router.refresh();
    } catch {
      toast("Couldn't delete it. Try again.", { failed: true });
    }
  }

  return (
    <button
      type="button"
      className="btn btn--sm btn--soft btn--danger"
      onClick={remove}
      disabled={removeDiscussion.isPending || removeReply.isPending}
      aria-label={
        props.kind === "discussion"
          ? "Delete this discussion"
          : `Delete the reply by ${props.author ?? "a Yousiverse member"}`
      }
    >
      Delete
    </button>
  );
}
