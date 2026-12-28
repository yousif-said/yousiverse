"use client";

import { keepPreviousData, skipToken, useMutation, useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@yousiverse/ui/components/dialog";
import { useState } from "react";
import { DEBOUNCE_MS, useSettled } from "@/components/find/use-palette-results";
import { PersonRow } from "@/components/people/person-row";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";
import { problemFrom } from "./problem";

export function InviteFriendsButton({ clubId }: { clubId: string }) {
  const trpc = useTRPC();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const search = useSettled(typed.trim(), DEBOUNCE_MS);
  const found = useQuery({
    ...trpc.clubs.friendsToInvite.queryOptions(
      open ? { id: clubId, search: search || undefined } : skipToken,
    ),
    placeholderData: keepPreviousData,
  });
  const friends = found.data?.friends ?? [];
  const invite = useMutation(trpc.clubs.invite.mutationOptions());

  async function send(username: string) {
    try {
      await invite.mutateAsync({ id: clubId, username });
      toast(`${username} invited`);
      await found.refetch();
    } catch (error) {
      toast(problemFrom(error, `Couldn't invite ${username}. Try again.`), { failed: true });
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setTyped("");
      }}
    >
      <DialogTrigger asChild>
        <button type="button" className="btn btn--soft">
          <Icon name="user" />
          Invite friends
        </button>
      </DialogTrigger>
      <DialogContent className="dialog--form">
        <DialogTitle>Invite friends</DialogTitle>
        {found.isPending && (
          <p className="dim" role="status">
            Finding your friends…
          </p>
        )}
        {found.isError && (
          <p className="error" role="alert">
            Couldn't load friends. Try again.
          </p>
        )}
        {found.data && friends.length === 0 && !typed && (
          <p className="dim">Only friends can be invited</p>
        )}
        {found.data && (friends.length > 0 || typed) && (
          <input
            className="input"
            type="search"
            aria-label="Search your friends"
            placeholder="Search your friends"
            autoComplete="off"
            maxLength={50}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
        )}
        {friends.length > 0 && (
          <ul>
            {friends.map((friend) => (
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
        {typed.trim() === search && search && !found.isFetching && friends.length === 0 && (
          <p className="dim" role="status">
            No friend by that name
          </p>
        )}
        {found.data?.more && <p className="hint">Search to find more of your friends</p>}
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
