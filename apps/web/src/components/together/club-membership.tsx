"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { confirmAction } from "@/components/ui/confirm";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { type Club, clubPath } from "@/lib/clubs";
import { useTRPC } from "@/trpc/client";
import { problemFrom } from "./problem";

type Props = {
  club: Pick<Club, "id" | "name" | "access">;
  isMember: boolean;

  invite?: string;
};

export function ClubMembership({ club, isMember, invite }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const [problem, setProblem] = useState<string>();
  const join = useMutation(trpc.clubs.join.mutationOptions());
  const leave = useMutation(trpc.clubs.leave.mutationOptions());
  const inviteOnly = club.access === "invite_only";

  async function change() {
    if (
      isMember &&
      inviteOnly &&
      !(await confirmAction({
        title: `Leave ${club.name}?`,
        body: "It is invite only, so you would need a new invite to come back.",
        confirm: "Leave",
      }))
    ) {
      return;
    }
    setProblem(undefined);
    try {
      if (isMember) {
        await leave.mutateAsync({ id: club.id });
        toast(`You left ${club.name}`);

        if (inviteOnly) router.push("/clubs");
      } else {
        await join.mutateAsync({ id: club.id, invite });
        toast(`You joined ${club.name}`);
        router.replace(clubPath(club.id));
      }
      router.refresh();
    } catch (error) {
      setProblem(
        problemFrom(error, "That did not go through. Check your connection and try again."),
      );
    }
  }

  const isPending = join.isPending || leave.isPending;
  return (
    <>
      {isMember ? (
        <button type="button" className="btn btn--soft" disabled={isPending} onClick={change}>
          Leave club
        </button>
      ) : (
        <button type="button" className="btn btn--primary" disabled={isPending} onClick={change}>
          <Icon name="plus" />
          Join club
        </button>
      )}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}
