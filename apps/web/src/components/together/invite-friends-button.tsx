"use client";

import { skipToken, useMutation, useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@yousiverse/ui/components/dialog";
import { useState } from "react";
import { PersonRow } from "@/components/people/person-row";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";
import { problemFrom } from "./problem";

/**
 * For a club's members: the dialog that lists their friends and invites them one at a time.
 * A friend who is invited is told on their alerts page and joins only if they accept.
 */
export function InviteFriendsButton({ clubId }: { clubId: string }) {
  const trpc = useTRPC();
  const [open, setOpen] = useState(false);
  const friends = useQuery(
    trpc.clubs.friendsToInvite.queryOptions(open ? { id: clubId } : skipToken),
  );
  const invite = useMutation(trpc.clubs.invite.mutationOptions());

  async function send(username: string) {
    try {
      await invite.mutateAsync({ id: clubId, username });
      toast(`${username} invited`);
      await friends.refetch();
    } catch (error) {
      toast(
        problemFrom(
          error,
          `${username} could not be invited. Check your connection and try again.`,
        ),
        { failed: true },
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="btn btn--soft">
          <Icon name="user" />
          Invite friends
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Invite friends</DialogTitle>
        {friends.isPending && (
          <p className="dim" role="status">
            Finding your friends…
          </p>
        )}
        {friends.isError && (
          <p className="error" role="alert">
            Your friends could not be loaded. Check your connection and try again.
          </p>
        )}
        {friends.data?.length === 0 && (
          <p className="dim">People who follow you and whom you follow can be invited.</p>
        )}
        {friends.data && friends.data.length > 0 && (
          <ul>
            {friends.data.map((friend) => (
              <PersonRow
                key={friend.username}
                person={{ ...friend, name: friend.name ?? friend.username }}
              >
                {friend.isMember ? (
                  <span className="hint">Member</span>
                ) : friend.invited ? (
                  <span className="hint">Invited</span>
                ) : (
                  <button
                    type="button"
                    className="btn btn--soft btn--sm"
                    disabled={invite.isPending}
                    onClick={() => send(friend.username)}
                  >
                    Invite<span className="sr-only"> {friend.username}</span>
                  </button>
                )}
              </PersonRow>
            ))}
          </ul>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <button type="button" className="btn btn--primary">
              Done
            </button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
