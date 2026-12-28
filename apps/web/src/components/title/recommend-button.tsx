"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from "@yousiverse/ui/components/dialog";
import { Textarea } from "@yousiverse/ui/components/textarea";
import { cn } from "cn";
import Link from "next/link";
import { useId, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";
import { AboutHead } from "./about-head";
import { CheckRow } from "./check-row";

const MAX_NOTE_LENGTH = 280;
const MAX_FRIENDS_AT_ONCE = 10;
const FRIENDS_OFFERED = 6;

type Props = {
  mediaId: string;
  title: string;
  art?: React.ReactNode;
};

export function RecommendButton({ mediaId, title, art }: Props) {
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
  const matching = everyone.filter(
    ({ username, name }) => username.includes(text) || (name ?? "").toLowerCase().includes(text),
  );
  const shown = [
    ...everyone.filter(({ username }) => chosen.includes(username)),
    ...matching.filter(({ username }) => !chosen.includes(username)).slice(0, FRIENDS_OFFERED),
  ];
  const choosable = everyone.length > 0;
  const full = chosen.length >= MAX_FRIENDS_AT_ONCE;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (chosen.length === 0) return;
    const note = String(new FormData(event.currentTarget).get("note")).trim();
    setProblem(undefined);
    try {
      await send.mutateAsync({ mediaId, usernames: chosen, note: note || undefined });
    } catch {
      setProblem("Couldn't send the recommendation. Try again.");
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
      <DialogContent className="dialog--form">
        <form onSubmit={submit} className="contents">
          <AboutHead heading="Recommend to a friend" title={title} art={art} />
          {friends.isError || sent.isError ? (
            <p role="alert" className="error">
              Couldn't load friends. Try again.
            </p>
          ) : !friends.data || !sent.data ? (
            <p className="dim" role="status">
              Loading friends…
            </p>
          ) : everyone.length === 0 ? (
            <p className="dim">
              No friends yet. Users who follow each other are friends.{" "}
              <Link className="link" href="/people">
                Find users
              </Link>
            </p>
          ) : (
            <>
              <p className="hint">Shows up in their notifications</p>
              {everyone.length > FRIENDS_OFFERED && (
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
              <ul className="rows rows--boxed">
                {shown.map(({ username, name, picture }) => {
                  const already = sent.data.includes(username);
                  const ticked = chosen.includes(username);
                  return (
                    <CheckRow
                      key={username}
                      checked={ticked || already}
                      disabled={already || (full && !ticked)}
                      leading={
                        <Avatar username={username} name={name} picture={picture} size={28} />
                      }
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
              {matching.length === 0 && <p className="dim">No friend by that name</p>}
              <div className="field">
                <label htmlFor={noteId}>
                  Note <span className="hint">(optional)</span>
                </label>
                <Textarea
                  id={noteId}
                  name="note"
                  maxLength={MAX_NOTE_LENGTH}
                  rows={2}
                  className="textarea--short"
                />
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
              <button
                type="button"
                className={cn("btn", choosable ? "btn--ghost" : "btn--primary")}
              >
                {choosable ? "Cancel" : "Done"}
              </button>
            </DialogClose>
            {choosable && (
              <button
                type="submit"
                className="btn btn--primary"
                disabled={send.isPending || chosen.length === 0}
              >
                Send
              </button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
