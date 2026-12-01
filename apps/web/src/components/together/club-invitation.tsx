"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";
import { problemFrom } from "./problem";

type Props = { club: { id: string; name: string } };

const NOT_DONE = "That did not go through. Check your connection and try again.";

/** Joins a club the viewer was invited to, from the list of their invitations. */
export function AcceptInvitationButton({ club }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const join = useMutation(trpc.clubs.join.mutationOptions());

  async function accept() {
    try {
      await join.mutateAsync({ id: club.id });
      toast(`You joined ${club.name}`);
      router.refresh();
    } catch (error) {
      toast(problemFrom(error, NOT_DONE), { failed: true });
    }
  }

  return (
    <button
      type="button"
      className="btn btn--sm btn--primary"
      disabled={join.isPending}
      onClick={accept}
    >
      Accept<span className="sr-only"> the invitation to {club.name}</span>
    </button>
  );
}

type DeclineProps = Props & {
  /** Where to go once it is declined: away from the club's own page. Left out to stay. */
  leaveTo?: string;
};

/** Turns down an invitation to a club. The member who sent it is not told. */
export function DeclineInvitationButton({ club, leaveTo }: DeclineProps) {
  const trpc = useTRPC();
  const router = useRouter();
  const decline = useMutation(trpc.clubs.declineInvitation.mutationOptions());

  async function turnDown() {
    try {
      await decline.mutateAsync({ id: club.id });
      toast("Invitation declined");
      if (leaveTo) router.push(leaveTo);
      router.refresh();
    } catch {
      toast(NOT_DONE, { failed: true });
    }
  }

  return (
    <button
      type="button"
      className={leaveTo ? "btn btn--soft" : "btn btn--sm btn--soft"}
      disabled={decline.isPending}
      onClick={turnDown}
    >
      Decline<span className="sr-only"> the invitation to {club.name}</span>
    </button>
  );
}
