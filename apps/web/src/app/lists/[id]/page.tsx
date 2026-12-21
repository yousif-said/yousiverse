import { cn } from "cn";
import type { Metadata } from "next";
import Link from "next/link";
import { Thumb } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { Meter, Score } from "@/components/media/score";
import { WantButton } from "@/components/media/want-button";
import { MemberName } from "@/components/member-name";
import { AddListTitles } from "@/components/together/add-found";
import { CopyLinkButton } from "@/components/together/copy-link-button";
import { ListDialog } from "@/components/together/list-dialog";
import { RemoveListItemButton } from "@/components/together/list-item-controls";
import { MoveListItemButtons } from "@/components/together/list-reorder";
import { Ambient } from "@/components/ui/ambient";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { LinkSegmented } from "@/components/ui/link-tabs";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { SortMenu } from "@/components/ui/sort-menu";
import { VisibilityChip } from "@/components/ui/visibility-chip";
import { pluralize } from "@/lib/format";
import { STATUS_ICONS, statusLabel } from "@/lib/library";
import { getMarks } from "@/lib/marks";
import { isMediaType, MEDIA, MEDIA_TYPES, type MediaType, mediaPath } from "@/lib/media";
import { previewOf } from "@/lib/preview";
import { ambientOf, titleKey, tonedClass, toneStyle } from "@/lib/titles";
import { getQueryClient, orNotFound, trpc } from "@/trpc/server";

type Props = PageProps<"/lists/[id]">;

const LIST_SORTS = ["custom", "year", "rating", "title"] as const;
type ListSort = (typeof LIST_SORTS)[number];
const LIST_SORT_LABELS: Record<ListSort, string> = {
  custom: "Custom order",
  year: "Release year",
  rating: "Your rating",
  title: "A to Z",
};
const isListSort = (value: unknown): value is ListSort => LIST_SORTS.includes(value as ListSort);

async function getList(params: Props["params"]) {
  const { id } = await params;
  return orNotFound(
    getQueryClient().fetchQuery(trpc.lists.get.queryOptions({ id })),
    `/lists/${id}`,
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const list = await getList(params);
  return {
    title: list.name,
    description: list.description,
    ...previewOf(list.name, list.description, list.items[0]),
  };
}

export default async function ListPage({ params, searchParams }: Props) {
  const [list, { type, sort }] = await Promise.all([getList(params), searchParams]);
  const marks = await getMarks(list.items.map((item) => item.mediaId));
  const lead = list.items[0];
  const held = MEDIA_TYPES.filter((medium) => list.items.some((item) => item.type === medium));
  const only = isMediaType(type) && held.includes(type) ? type : undefined;
  const chosenSort: ListSort = isListSort(sort) ? sort : "custom";
  const numbered = list.items.map((item, index) => ({ ...item, place: index + 1 }));
  const filtered = only ? numbered.filter((item) => item.type === only) : numbered;
  const shown = [...filtered].sort((a, b) => {
    if (chosenSort === "year") {
      return (b.releaseYear ?? 0) - (a.releaseYear ?? 0) || a.title.localeCompare(b.title);
    }
    if (chosenSort === "rating") {
      return (
        (marks.rating.get(b.mediaId) ?? -1) - (marks.rating.get(a.mediaId) ?? -1) ||
        a.title.localeCompare(b.title)
      );
    }
    if (chosenSort === "title") {
      return a.title.localeCompare(b.title);
    }
    return a.place - b.place;
  });
  const finishedCount = list.items.filter(
    (item) => marks.status.get(item.mediaId) === "finished",
  ).length;
  const mediaIds = list.items.map((item) => item.mediaId);
  const canReorder = list.isOwner && !only && chosenSort === "custom" && list.items.length > 1;
  const itemsOf = (medium?: MediaType, nextSort: ListSort = chosenSort) => {
    const query = new URLSearchParams();
    if (medium) query.set("type", medium);
    if (nextSort !== "custom") query.set("sort", nextSort);
    return query.size > 0 ? `/lists/${list.id}?${query}` : `/lists/${list.id}`;
  };

  return (
    <>
      <Ambient src={lead ? ambientOf(lead) : null} />
      <div className={cn("page page--narrow", tonedClass(lead))} style={toneStyle(lead)}>
        <Crumb href="/lists">Lists</Crumb>
        <div className="list-banner">
          {list.items.length > 0 && (
            <div className="list-banner__mosaic" aria-hidden="true">
              {list.items.slice(0, 4).map((item) => (
                <Thumb key={item.mediaId} title={item} link={false} />
              ))}
            </div>
          )}
          <PageHeader
            size="item"
            title={list.name}
            eyebrow={
              list.mediaTypes.length > 0 && (
                <div className="tile__meta">
                  {list.mediaTypes.map((mediaType) => (
                    <span key={mediaType} className={`med med--${mediaType}`}>
                      <Icon name={MEDIA[mediaType].icon} size="sm" />
                      {MEDIA[mediaType].label}
                    </span>
                  ))}
                </div>
              )
            }
            actions={
              <>
                {list.isOwner && (
                  <AddListTitles
                    listId={list.id}
                    types={list.mediaTypes}
                    added={list.items.map(titleKey)}
                  />
                )}
                <CopyLinkButton path={`/lists/${list.id}`}>
                  <Icon name="link" />
                  Copy link
                </CopyLinkButton>
                {list.isOwner && (
                  <ListDialog
                    list={{
                      id: list.id,
                      name: list.name,
                      description: list.description,
                      visibility: list.visibility,
                      mediaTypes: list.mediaTypes,
                    }}
                  />
                )}
              </>
            }
          >
            {list.description && <p className="lede whitespace-pre-line">{list.description}</p>}
            <div className="tile__meta">
              <Avatar
                username={list.owner}
                name={list.ownerName}
                picture={list.ownerPicture}
                size={26}
                linked
              />
              <span>
                {list.isOwner ? (
                  "Your list"
                ) : (
                  <>
                    By <MemberName username={list.owner} />
                  </>
                )}{" "}
                · {pluralize(list.items.length, "title")}
              </span>
              <VisibilityChip visibility={list.visibility} />
            </div>
            {list.items.length > 0 && (
              <div className="list-progress">
                <Meter value={(finishedCount / list.items.length) * 100} />
                <span className="hint">
                  <b className="text-[var(--fg)]">
                    {finishedCount} of {list.items.length}
                  </b>{" "}
                  finished
                </span>
              </div>
            )}
          </PageHeader>
        </div>

        {(held.length > 1 || list.items.length > 1) && (
          <div className="toolbar toolbar--first">
            <div className="toolbar__group max-w-full min-w-0">
              {held.length > 1 && (
                <LinkSegmented
                  small
                  label="Filter titles by medium"
                  choices={[
                    { href: itemsOf(undefined), label: "Everything", current: !only },
                    ...held.map((medium) => ({
                      href: itemsOf(medium),
                      label: MEDIA[medium].label,
                      current: medium === only,
                      icon: MEDIA[medium].icon,
                      iconClassName: `c-${medium}`,
                    })),
                  ]}
                />
              )}
            </div>
            {list.items.length > 1 && (
              <div className="toolbar__group">
                <SortMenu
                  label="Sort list"
                  chosen={chosenSort}
                  choices={LIST_SORTS.map((option) => ({
                    value: option,
                    label: LIST_SORT_LABELS[option],
                    href: itemsOf(only, option),
                  }))}
                />
              </div>
            )}
          </div>
        )}
        {list.items.length === 0 ? (
          <div className="empty">
            <h2 className="d3">This list is empty</h2>
          </div>
        ) : shown.length === 0 ? (
          <div className="empty">
            <p>No titles match this filter</p>
            <Link className="btn btn--soft btn--sm" href={`/lists/${list.id}`} scroll={false}>
              Show the whole list
            </Link>
          </div>
        ) : (
          <ol className="list-rows">
            {shown.map((item, idx) => {
              const status = marks.status.get(item.mediaId);
              return (
                <li key={item.mediaId} className="rank">
                  <span className="rank__n">{chosenSort === "custom" ? item.place : idx + 1}</span>
                  <Thumb title={item} decorative />
                  <div className="min-w-0">
                    <Link
                      className="row__title row__title--lead block"
                      href={mediaPath(item.type, item.providerId)}
                    >
                      {item.title}
                    </Link>
                    <div className="row__sub">
                      <Medium type={item.type} />
                      <span>{item.releaseYear ?? ""}</span>
                      {status && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Icon name={STATUS_ICONS[status]} size="sm" />
                            {statusLabel(status, item.type)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="row__end">
                    <Score value={marks.rating.get(item.mediaId)} />
                    {!status && (
                      <WantButton mediaId={item.mediaId} type={item.type} title={item.title} />
                    )}
                    {canReorder && (
                      <MoveListItemButtons
                        listId={list.id}
                        mediaIds={mediaIds}
                        index={idx}
                        title={item.title}
                      />
                    )}
                    {list.isOwner && (
                      <RemoveListItemButton
                        listId={list.id}
                        mediaId={item.mediaId}
                        title={item.title}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </>
  );
}
