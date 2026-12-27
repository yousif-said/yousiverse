import type { RouterOutputs } from "@yousiverse/api";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { YearMeta } from "@/components/media/title-card";
import { TitleRow } from "@/components/media/title-row";
import { MemberName } from "@/components/member-name";
import { ReportButton } from "@/components/safety/report-button";
import { getMe } from "@/components/shell/viewer";
import { DeletePostButton } from "@/components/together/delete-post-button";
import { EditPostButton } from "@/components/together/edit-post-button";
import { MessageReplies } from "@/components/together/message-replies";
import { ReplyComposer } from "@/components/together/reply-composer";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { Reactions } from "@/components/ui/reactions";
import { clubPath } from "@/lib/clubs";
import { agoLabel, dayOf, midSentence } from "@/lib/days";
import { pluralize } from "@/lib/format";
import { getQueryClient, orNotFound, trpc } from "@/trpc/server";

type Props = PageProps<"/clubs/[id]/discussions/[threadId]">;

async function getThread(params: Props["params"]) {
  const { id, threadId } = await params;
  const thread = await orNotFound(
    getQueryClient().fetchQuery(trpc.discussions.get.queryOptions({ id: threadId })),
    `/clubs/${id}/discussions/${threadId}`,
  );
  if (thread.club.id !== id) notFound();
  return thread;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const thread = await getThread(params);
  return { title: `${thread.title} · ${thread.club.name}` };
}

type Reply = RouterOutputs["discussions"]["get"]["replies"][number];

type MessageProps = {
  author: string | null;
  authorName: string | null;
  authorPicture: string | null;
  at: string | Date;
  edited: boolean;
  body: string;
  first?: boolean;
  actions?: React.ReactNode;
  children?: React.ReactNode;
};

function Message({
  author,
  authorName,
  authorPicture,
  at,
  edited,
  body,
  first,
  actions,
  children,
}: MessageProps) {
  return (
    <li className={first ? "msg msg-card msg--first" : "msg msg-card"}>
      <Avatar username={author} name={authorName} picture={authorPicture} size={40} linked />
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <b>
            <MemberName username={author} />
          </b>
          <span className="hint" aria-hidden="true">
            ·
          </span>
          <span className="hint">
            {agoLabel(dayOf(new Date(at)))}
            {edited && " · edited"}
          </span>
          {first && <span className="chip">OP</span>}
          <span className="ml-auto flex gap-2">{actions}</span>
        </div>
        <p className="msg__body">{body}</p>
        {children}
      </div>
    </li>
  );
}

function ReplyActions({ reply, answered }: { reply: Reply; answered?: boolean }) {
  return (
    <>
      {reply.canEdit && <EditPostButton kind="reply" id={reply.id} body={reply.body} />}
      {reply.canRemove && (
        <DeletePostButton kind="reply" id={reply.id} author={reply.author} answered={answered} />
      )}
      {!reply.mine && (
        <ReportButton
          about={{
            subject: "post",
            postId: reply.id,
            author: reply.authorName ?? reply.author ?? "A Yousiverse member",
          }}
        />
      )}
    </>
  );
}

function ReplyReactions({ reply }: { reply: Reply }) {
  return (
    <Reactions
      kind="post"
      id={reply.id}
      likes={reply.likes}
      dislikes={reply.dislikes}
      liked={reply.liked}
      mine={reply.mine}
    />
  );
}

function NestedReplies({ replies, canReact }: { replies: Reply[]; canReact: boolean }) {
  if (replies.length === 0) return null;
  return (
    <ul className="replies__list">
      {replies.map((reply) => (
        <li key={reply.id} className="reply">
          <Avatar
            username={reply.author}
            name={reply.authorName}
            picture={reply.authorPicture}
            size={28}
            linked
          />
          <div className="min-w-0">
            <div className="reply__who">
              <MemberName username={reply.author} />
              <span className="review__when">
                {agoLabel(dayOf(new Date(reply.createdAt)))}
                {reply.editedAt !== null && " · edited"}
              </span>
            </div>
            <p className="reply__body">{reply.body}</p>
            <div className="reply__acts">
              {canReact && <ReplyReactions reply={reply} />}
              <ReplyActions reply={reply} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function DiscussionPage({ params }: Props) {
  const [thread, viewer] = await Promise.all([getThread(params), getMe()]);
  const started = midSentence(agoLabel(dayOf(new Date(thread.createdAt))));
  const messages = thread.replies.filter((reply) => reply.parentId === null);

  return (
    <div className="page page--narrow">
      <Crumb href={clubPath(thread.club.id)}>{thread.club.name}</Crumb>
      <div className="panel thread-head">
        <PageHeader size="item" title={thread.title}>
          <p className="dim">
            {pluralize(thread.replies.length, "reply", "replies")} · started {started}
          </p>
          {thread.about && (
            <div className="thread-about-card">
              <TitleRow title={thread.about} sub={<YearMeta title={thread.about} />} />
            </div>
          )}
        </PageHeader>
      </div>
      <ol className="thread-feed">
        <Message
          author={thread.author}
          authorName={thread.authorName}
          authorPicture={thread.authorPicture}
          at={thread.createdAt}
          edited={thread.editedAt !== null}
          body={thread.body}
          first
          actions={
            <>
              {thread.canEdit && (
                <EditPostButton
                  kind="discussion"
                  id={thread.id}
                  title={thread.title}
                  body={thread.body}
                />
              )}
              {thread.canRemove && (
                <DeletePostButton kind="discussion" id={thread.id} clubId={thread.club.id} />
              )}
              {!thread.mine && (
                <ReportButton
                  about={{ subject: "discussion", threadId: thread.id, name: thread.title }}
                />
              )}
            </>
          }
        >
          {thread.isMember && (
            <div className="msg__foot">
              <Reactions
                kind="discussion"
                id={thread.id}
                likes={thread.likes}
                dislikes={thread.dislikes}
                liked={thread.liked}
                mine={thread.mine}
              />
            </div>
          )}
        </Message>
        {messages.map((message) => {
          const replies = thread.replies.filter((reply) => reply.parentId === message.id);
          const nested = <NestedReplies replies={replies} canReact={thread.isMember} />;
          return (
            <Message
              key={message.id}
              author={message.author}
              authorName={message.authorName}
              authorPicture={message.authorPicture}
              at={message.createdAt}
              edited={message.editedAt !== null}
              body={message.body}
              actions={<ReplyActions reply={message} answered={replies.length > 0} />}
            >
              {thread.isMember ? (
                <MessageReplies
                  threadId={thread.id}
                  messageId={message.id}
                  author={message.author}
                  reactions={<ReplyReactions reply={message} />}
                >
                  {nested}
                </MessageReplies>
              ) : (
                nested
              )}
            </Message>
          );
        })}
      </ol>
      {thread.isMember ? (
        <div className="thread-composer">
          <ReplyComposer
            threadId={thread.id}
            username={viewer?.username ?? null}
            name={viewer?.name ?? null}
            picture={viewer?.picture ?? null}
          />
        </div>
      ) : (
        <div className="note mt-5">
          <Icon name="info" />
          <span>
            <Link className="link" href={clubPath(thread.club.id)}>
              Join {thread.club.name}
            </Link>{" "}
            to reply
          </span>
        </div>
      )}
    </div>
  );
}
