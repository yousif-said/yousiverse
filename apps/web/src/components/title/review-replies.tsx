"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { MemberName } from "@/components/member-name";
import { ReportDialog } from "@/components/safety/report-dialog";
import { Avatar } from "@/components/ui/avatar";
import { confirmAction } from "@/components/ui/confirm";
import { Icon } from "@/components/ui/icon";
import { Reactions } from "@/components/ui/reactions";
import { toast } from "@/components/ui/toast";
import { agoLabel, dayOf } from "@/lib/days";
import { pluralize } from "@/lib/format";
import { useTRPC } from "@/trpc/client";

const MAX_REPLY_LENGTH = 1000;

type Props = {
  reviewId: string;
  count: number;
  author: string | null;
};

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
  const anchor = `replies-${reviewId}`;
  // A link from the notifications names these replies, and arrives with them open.
  useEffect(() => {
    if (window.location.hash === `#${anchor}`) setOpen(true);
  }, [anchor]);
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
      toast("Couldn't post your reply. Try again.", {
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
      body: "This can't be undone.",
      confirm: "Delete",
    });
    if (!sure) return;
    try {
      await remove.mutateAsync({ id });
    } catch {
      toast("Couldn't delete the reply. Try again.", {
        failed: true,
      });
      return;
    }
    toast("Reply deleted");
    await refresh();
  }

  if (!open) {
    return (
      <div className="replies" id={anchor}>
        <button
          type="button"
          className={count > 0 ? "btn btn--soft btn--sm" : "link hint"}
          aria-expanded={false}
          onClick={() => setOpen(true)}
        >
          {count > 0 ? pluralize(count, "reply", "replies") : "Reply"}
          <span className="sr-only"> to {whose}</span>
          {count > 0 && <Icon name="chev-d" size="sm" />}
        </button>
      </div>
    );
  }

  return (
    <div className="replies" id={anchor}>
      <button type="button" className="link hint" aria-expanded onClick={() => setOpen(false)}>
        Hide replies
        <span className="sr-only"> to {whose}</span>
      </button>
      {replies.isError && (
        <p role="alert" className="error">
          Couldn't load replies. Try again.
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
                size={28}
                linked
              />
              <div className="min-w-0">
                <div className="reply__who">
                  <MemberName username={each.author} />
                  <span className="review__when">{agoLabel(dayOf(new Date(each.createdAt)))}</span>
                </div>
                <p className="reply__body">{each.body}</p>
                <div className="reply__acts">
                  <Reactions
                    kind="reply"
                    id={each.id}
                    likes={each.likes}
                    dislikes={each.dislikes}
                    liked={each.liked}
                    mine={each.mine}
                  />
                  {each.canDelete && (
                    <button
                      type="button"
                      className="btn btn--soft btn--danger btn--sm"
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
