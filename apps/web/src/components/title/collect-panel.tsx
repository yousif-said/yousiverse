import Link from "next/link";
import { Average } from "@/components/media/score";
import { getViewer } from "@/components/shell/viewer";
import { Icon } from "@/components/ui/icon";
import type { MediaType } from "@/lib/media";
import { getQueryClient, trpc } from "@/trpc/server";
import { AddToList } from "./add-to-list";
import { PickForClub } from "./pick-for-club";

const ROW = { padding: "7px 8px", margin: "0 -8px" };

type Props = {
  title: { mediaId: string; type: MediaType; title: string };
};

/**
 * The viewer's lists that hold this title and their clubs that picked it, with the ways to add
 * it to more.
 */
export async function CollectPanel({ title }: Props) {
  const { mediaId } = title;
  const queryClient = getQueryClient();
  const [holding, ownLists, clubs, viewer] = await Promise.all([
    queryClient.fetchQuery(trpc.lists.forTitle.queryOptions({ mediaId })),
    queryClient.fetchQuery(trpc.lists.mine.queryOptions()),
    queryClient.fetchQuery(trpc.clubs.forTitle.queryOptions({ mediaId })),
    // Already fetched for the sidebar, which lists the person's clubs.
    getViewer(),
  ]);
  const lists = holding.flatMap((held) => {
    const list = ownLists.find((own) => own.id === held.id);
    return list ? { ...held, visibility: list.visibility, itemCount: list.itemCount } : [];
  });
  const on = lists.filter((list) => list.contains);
  const pickedBy = clubs.filter((club) => club.picked);

  return (
    <Panel>
      {on.map((list) => (
        <Link
          key={list.id}
          className="row"
          href={`/lists/${list.id}`}
          style={{ ...ROW, gridTemplateColumns: "auto minmax(0, 1fr)" }}
        >
          <Icon name="list" />
          <span className="row__title">{list.name}</span>
        </Link>
      ))}
      {pickedBy.map((club) => (
        <Link
          key={club.id}
          className="row"
          href={`/clubs/${club.id}`}
          style={{ ...ROW, gridTemplateColumns: "auto minmax(0, 1fr) auto" }}
        >
          <Icon name="clubs" />
          <span className="row__title">{club.name}</span>
          <Average value={club.average} />
        </Link>
      ))}
      <div
        className="flex flex-wrap gap-2"
        style={{ marginTop: on.length > 0 || pickedBy.length > 0 ? 8 : 0 }}
      >
        <AddToList mediaId={mediaId} title={title.title} type={title.type} lists={lists} />
        <PickForClub
          mediaId={mediaId}
          type={title.type}
          clubs={clubs}
          inAClub={(viewer?.clubs.length ?? 0) > 0}
        />
      </div>
    </Panel>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="panel">
      <div className="panel__head">
        <h3 className="panel__title">Lists and clubs</h3>
      </div>
      <div className="flex flex-col gap-2">{children}</div>
    </div>
  );
}
