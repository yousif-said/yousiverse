"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@yousiverse/ui/components/dialog";
import { Textarea } from "@yousiverse/ui/components/textarea";
import Link from "next/link";
import { useId, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";
import { CheckRow } from "./check-row";

// Matches the limits the API enforces.
const MAX_NOTE_LENGTH = 280;
const MAX_FRIENDS_AT_ONCE = 10;
/** With more friends than this, a box narrows the list by name. */
const SEARCH_FROM = 8;

type Props = { mediaId: string; title: string };

/**
 * Recommends a title to friends, with a few words if the person likes. Nothing is sent until
 * Send is pressed. A friend already sent this title is shown as such and cannot be sent it again.
 */
export function RecommendButton({ mediaId, title }: Props) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const noteId = useId();
  const searchId = useId();
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState<string>();
  const friends = useQuery({ ...trpc.recommendations.friends.queryOptions(), enabled: open });
  const sent = useQuery({ ...trpc.recommend.sentFor.queryOptions({ mediaId }), enabled: open });
  const send = useMutation(trpc.recommend.send.mutationOptions());

  const text = typed.trim().toLowerCase();
  const everyone = friends.data ?? [];
  const shown = everyone.filter(
    ({ username, name }) => username.includes(text) || (name ?? "").toLowerCase().includes(text),
  );
  const full = chosen.length >= MAX_FRIENDS_AT_ONCE;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (chosen.length === 0) return;
    const note = String(new FormData(event.currentTarget).get("note")).trim();
    setProblem(undefined);
    try {
      await send.mutateAsync({ mediaId, usernames: chosen, note: note || undefined });
    } catch {
      setProblem("That could not be sent. Check your connection and try again.");
      return;
    }
    await queryClient.invalidateQueries({
      queryKey: trpc.recommend.sentFor.queryKey({ mediaId }),
    });
    toast(
      <>
        Recommended <cite>{title}</cite>
      </>,
    );
    setOpen(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setChosen([]);
        setTyped("");
        setProblem(undefined);
      }}
    >
      <DialogTrigger asChild>
        <button type="button" className="btn btn--sm btn--soft">
          <Icon name="user" size="sm" />
          Recommend
        </button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="contents">
          <DialogTitle>Recommend to a friend</DialogTitle>
          {friends.isError || sent.isError ? (
            <p role="alert" className="error">
              Your friends could not be loaded. Check your connection and try again.
            </p>
          ) : !friends.data || !sent.data ? (
            <p className="dim" role="status">
              Loading your friends
            </p>
          ) : everyone.length === 0 ? (
            <p className="dim">
              Friends are users who follow each other.{" "}
              <Link className="link" href="/people">
                Find users
              </Link>
            </p>
          ) : (
            <>
              <DialogDescription>
                They will see <cite>{title}</cite> in their notifications.
              </DialogDescription>
              {everyone.length > SEARCH_FROM && (
                <div className="field">
                  <label className="sr-only" htmlFor={searchId}>
                    Search your friends
                  </label>
                  <input
                    id={searchId}
                    className="input"
                    type="search"
                    value={typed}
                    placeholder="Search your friends"
                    autoComplete="off"
                    onChange={(event) => setTyped(event.target.value)}
                  />
                </div>
              )}
              <ul className="rows rows--scroll">
                {shown.map(({ username, name }) => {
                  const already = sent.data.includes(username);
                  const ticked = chosen.includes(username);
                  return (
                    <CheckRow
                      key={username}
                      checked={ticked || already}
                      disabled={already || (full && !ticked)}
                      onChange={(on) =>
                        setChosen((now) =>
                          on ? [...now, username] : now.filter((each) => each !== username),
                        )
                      }
                      name={name ?? username}
                      sub={already ? "Already recommended" : `@${username}`}
                    />
                  );
                })}
              </ul>
              {shown.length === 0 && <p className="dim">No friend by that name.</p>}
              <div className="field">
                <label htmlFor={noteId}>Add a note (optional)</label>
                <Textarea id={noteId} name="note" maxLength={MAX_NOTE_LENGTH} rows={2} />
              </div>
            </>
          )}
          {problem && (
            <p role="alert" className="error">
              {problem}
            </p>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <button type="button" className="btn btn--ghost">
                Cancel
              </button>
            </DialogClose>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={send.isPending || chosen.length === 0}
            >
              Send
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
