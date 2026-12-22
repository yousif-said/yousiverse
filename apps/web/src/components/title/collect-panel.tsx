import Link from "next/link";
import { Thumb } from "@/components/media/artwork";
import { Average } from "@/components/media/score";
import { Icon } from "@/components/ui/icon";
import type { TitleArt } from "@/lib/titles";
import { getQueryClient, trpc } from "@/trpc/server";
import { AddToList } from "./add-to-list";
import { PickForClub } from "./pick-for-club";
import { RecommendButton } from "./recommend-button";

const ROW = { padding: "7px 8px", margin: "0 -8px" };

type Props = {
  title: TitleArt & { mediaId: string };
};

export async function getCollecting(mediaId: string) {
  const queryClient = getQueryClient();
  const [holding, ownLists, clubs] = await Promise.all([
    queryClient.fetchQuery(trpc.lists.forTitle.queryOptions({ mediaId })),
    queryClient.fetchQuery(trpc.lists.mine.queryOptions()),
    queryClient.fetchQuery(trpc.clubs.forTitle.queryOptions({ mediaId })),
  ]);
  const lists = holding.flatMap((held) => {
    const list = ownLists.find((own) => own.id === held.id);
    return list ? { ...held, visibility: list.visibility, itemCount: list.itemCount } : [];
  });
  return { lists, clubs };
}

export async function CollectActions({ title }: Props) {
  const { mediaId } = title;
  const { lists, clubs } = await getCollecting(mediaId);
  const art = <Thumb title={title} link={false} />;
  return (
    <>
      <AddToList mediaId={mediaId} title={title.title} type={title.type} lists={lists} art={art} />
      <PickForClub
        mediaId={mediaId}
        title={title.title}
        type={title.type}
        clubs={clubs}
        art={art}
      />
      <RecommendButton mediaId={mediaId} title={title.title} art={art} />
    </>
  );
}

export async function CollectPanel({ title }: Props) {
  const { lists, clubs } = await getCollecting(title.mediaId);
  const on = lists.filter((list) => list.contains);
  const pickedBy = clubs.filter((club) => club.picked);
  if (on.length + pickedBy.length === 0) return null;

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
