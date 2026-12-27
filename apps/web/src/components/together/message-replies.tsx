"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

type Props = {
  threadId: string;
  messageId: string;
  author: string | null;
  reactions: React.ReactNode;
  /** The replies already under the message. */
  children?: React.ReactNode;
};

/** The foot of one message: its reactions, the replies under it, and a place to write another. */
export function MessageReplies({ threadId, messageId, author, reactions, children }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const bodyId = useId();
  const [open, setOpen] = useState(false);
  const reply = useMutation(trpc.discussions.reply.mutationOptions());
  const to = author ?? "a Yousiverse member";

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = String(new FormData(event.currentTarget).get("body")).trim();
    if (!body) return;
    try {
      await reply.mutateAsync({ threadId, parentId: messageId, body });
    } catch {
      toast("Couldn't post your reply. Try again.", { failed: true });
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <div className="msg__foot">
        {reactions}
        <button
          type="button"
          className="link hint"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Cancel" : "Reply"}
          <span className="sr-only">{open ? ` your reply to ${to}` : ` to ${to}`}</span>
        </button>
      </div>
      {children}
      {open && (
        <form className="replies__form" onSubmit={send}>
          <label className="sr-only" htmlFor={bodyId}>
            Your reply to {to}
          </label>
          <textarea
            id={bodyId}
            className="textarea"
            name="body"
            required
            // biome-ignore lint/a11y/noAutofocus: pressing Reply asks for this box.
            autoFocus
            rows={2}
            maxLength={5000}
            placeholder={`Reply to ${to}`}
          />
          <button type="submit" className="btn btn--soft btn--sm" disabled={reply.isPending}>
            Reply
          </button>
        </form>
      )}
    </>
  );
}
