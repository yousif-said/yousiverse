import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { YearMeta } from "@/components/media/title-card";
import { TitleRow } from "@/components/media/title-row";
import { MemberName } from "@/components/member-name";
import { getViewer } from "@/components/shell/viewer";
import { DeletePostButton } from "@/components/together/delete-post-button";
import { EditPostButton } from "@/components/together/edit-post-button";
import { ReplyComposer } from "@/components/together/reply-composer";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { Crumb, PageHeader } from "@/components/ui/page-header";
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
  // A discussion only has a page under its own club.
  if (thread.club.id !== id) notFound();
  return thread;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const thread = await getThread(params);
  return { title: `${thread.title} · ${thread.club.name}` };
}

type MessageProps = {
  author: string | null;
  authorName: string | null;
  authorPicture: string | null;
  /** When it was posted. */
  at: string | Date;
  edited: boolean;
  body: string;
  /** The opening post reads a little larger than the replies to it. */
  first?: boolean;
  /** The edit and delete buttons, for someone allowed to use them. */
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
  children,
}: MessageProps) {
  return (
    <li className={first ? "msg msg--first" : "msg"}>
      <Avatar username={author} name={authorName} picture={authorPicture} size={44} />
      <div>
        <div className="flex items-baseline gap-2.5">
          <b>{author ? <MemberName username={author} /> : "A former member"}</b>
          <span className="hint">
            {agoLabel(dayOf(new Date(at)))}
            {edited && " · edited"}
          </span>
          <span className="ml-auto flex gap-2">{children}</span>
        </div>
        <p className="msg__body">{body}</p>
      </div>
    </li>
  );
}

export default async function DiscussionPage({ params }: Props) {
  const [thread, viewer] = await Promise.all([getThread(params), getViewer()]);
  const started = midSentence(agoLabel(dayOf(new Date(thread.createdAt))));

  return (
    <div className="page page--narrow">
      <Crumb href={clubPath(thread.club.id)}>{thread.club.name}</Crumb>
      <PageHeader size="item" title={thread.title}>
        <p className="dim">
          {pluralize(thread.replies.length, "reply", "replies")} · started {started}
        </p>
        {thread.about && (
          <div>
            <p className="label">About</p>
            <TitleRow
              // Drawn out by its own padding, so the artwork lines up with the heading.
              className="-mx-3"
              title={thread.about}
              sub={<YearMeta title={thread.about} />}
            />
          </div>
        )}
      </PageHeader>
      <ol>
        <Message
          author={thread.author}
          authorName={thread.authorName}
          authorPicture={thread.authorPicture}
          at={thread.createdAt}
          edited={thread.editedAt !== null}
          body={thread.body}
          first
        >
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
        </Message>
        {thread.replies.map((reply) => (
          <Message
            key={reply.id}
            author={reply.author}
            authorName={reply.authorName}
            authorPicture={reply.authorPicture}
            at={reply.createdAt}
            edited={reply.editedAt !== null}
            body={reply.body}
          >
            {reply.canEdit && <EditPostButton kind="reply" id={reply.id} body={reply.body} />}
            {reply.canRemove && (
              <DeletePostButton kind="reply" id={reply.id} author={reply.author} />
            )}
          </Message>
        ))}
      </ol>
      {thread.isMember ? (
        <ReplyComposer
          threadId={thread.id}
          username={viewer?.username ?? null}
          name={viewer?.name ?? null}
          picture={viewer?.picture ?? null}
        />
      ) : (
        <div className="note mt-5">
          <Icon name="info" />
          <span>
            <Link className="link" href={clubPath(thread.club.id)}>
              Join {thread.club.name}
            </Link>{" "}
            to reply.
          </span>
        </div>
      )}
    </div>
  );
}
