"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { MemberName } from "@/components/member-name";
import { ReportDialog } from "@/components/safety/report-dialog";
import { Avatar } from "@/components/ui/avatar";
import { confirmAction } from "@/components/ui/confirm";
import { toast } from "@/components/ui/toast";
import { agoLabel, dayOf } from "@/lib/days";
import { pluralize } from "@/lib/format";
import { useTRPC } from "@/trpc/client";

// Matches the limit the API enforces.
const MAX_REPLY_LENGTH = 1000;

type Props = {
  reviewId: string;
  /** How many replies the viewer may read. */
  count: number;
  /** Whose review it is, for the labels: "Reply to ada's review". Null for the viewer's own. */
  author: string | null;
};

/**
 * The replies under one review, behind a line that opens them, and the box to add one. They
 * are fetched only when opened, so a page of reviews asks for none until someone looks.
 */
export function ReviewReplies({ reviewId, count, author }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const bodyId = useId();
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState<{ replyId: string; author: string }>();
  const input = { reviewId };
  const replies = useQuery({ ...trpc.reviews.replies.queryOptions(input), enabled: open });
  const reply = useMutation(trpc.reviews.reply.mutationOptions());
  const remove = useMutation(trpc.reviews.removeReply.mutationOptions());
  const whose = author ? `${author}’s review` : "your review";

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: trpc.reviews.replies.queryKey(input) });
    router.refresh();
  }

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = String(new FormData(form).get("body")).trim();
    if (!body) return;
    try {
      await reply.mutateAsync({ reviewId, body });
    } catch {
      toast("Your reply could not be posted. Check your connection and try again.", {
        failed: true,
      });
      return;
    }
    form.reset();
    await refresh();
  }

  async function deleteReply(id: string) {
    const sure = await confirmAction({
      title: "Delete this reply?",
      body: "This cannot be undone.",
      confirm: "Delete",
    });
    if (!sure) return;
    try {
      await remove.mutateAsync({ id });
    } catch {
      toast("The reply could not be deleted. Check your connection and try again.", {
        failed: true,
      });
      return;
    }
    toast("Reply deleted");
    await refresh();
  }

  if (!open) {
    return (
      <div className="replies">
        <button
          type="button"
          className="link hint"
          aria-expanded={false}
          onClick={() => setOpen(true)}
        >
          {count > 0 ? pluralize(count, "reply", "replies") : "Reply"}
          <span className="sr-only"> to {whose}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="replies">
      <button type="button" className="link hint" aria-expanded onClick={() => setOpen(false)}>
        Hide replies
        <span className="sr-only"> to {whose}</span>
      </button>
      {replies.isError && (
        <p role="alert" className="error">
          The replies could not be loaded. Check your connection and try again.
        </p>
      )}
      {replies.data && replies.data.length > 0 && (
        <ul className="replies__list">
          {replies.data.map((each) => (
            <li key={each.id} className="reply">
              <Avatar
                username={each.author}
                name={each.authorName}
                picture={each.authorPicture}
                size={26}
              />
              <div className="min-w-0">
                <div className="reply__who">
                  <MemberName username={each.author} />
                  <span className="review__when">{agoLabel(dayOf(new Date(each.createdAt)))}</span>
                </div>
                <p className="reply__body">{each.body}</p>
                <div className="reply__acts">
                  {each.canDelete && (
                    <button
                      type="button"
                      className="link hint"
                      disabled={remove.isPending}
                      onClick={() => deleteReply(each.id)}
                    >
                      Delete
                      <span className="sr-only"> this reply</span>
                    </button>
                  )}
                  {!each.mine && each.author && (
                    <button
                      type="button"
                      className="link hint"
                      onClick={() =>
                        setReporting({
                          replyId: each.id,
                          author: each.authorName ?? each.author ?? "",
                        })
                      }
                    >
                      Report
                      <span className="sr-only"> {each.authorName ?? each.author}’s reply</span>
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form className="replies__form" onSubmit={send}>
        <label className="sr-only" htmlFor={bodyId}>
          Reply to {whose}
        </label>
        <textarea
          id={bodyId}
          className="textarea"
          name="body"
          required
          rows={2}
          maxLength={MAX_REPLY_LENGTH}
          placeholder="Write a reply"
        />
        <button type="submit" className="btn btn--soft btn--sm" disabled={reply.isPending}>
          Reply
        </button>
      </form>
      {reporting && (
        <ReportDialog
          about={{ subject: "reply", ...reporting }}
          open
          onOpenChange={(still) => !still && setReporting(undefined)}
        />
      )}
    </div>
  );
}
