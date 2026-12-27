import { cn } from "cn";
import type { Metadata } from "next";
import Link from "next/link";
import { Thumb } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { Meter, Score } from "@/components/media/score";
import { StatusMenu } from "@/components/media/status-menu";
import { MemberName } from "@/components/member-name";
import { ReportButton } from "@/components/safety/report-button";
import { AddListTitles } from "@/components/together/add-found";
import { CopyLinkButton } from "@/components/together/copy-link-button";
import { ListDialog } from "@/components/together/list-dialog";
import { RemoveListItemButton } from "@/components/together/list-item-controls";
import { ReorderRows } from "@/components/together/list-reorder";
import { Ambient } from "@/components/ui/ambient";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { LinkTabs } from "@/components/ui/link-tabs";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { ShowMore } from "@/components/ui/show-more";
import { SortMenu } from "@/components/ui/sort-menu";
import { VisibilityChip } from "@/components/ui/visibility-chip";
import { pluralize } from "@/lib/format";
import { SHOW_STEP, shownFrom } from "@/lib/library-view";
import { getMarks } from "@/lib/marks";
import { isMediaType, MEDIA, MEDIA_TYPES, type MediaType, mediaPath } from "@/lib/media";
import { previewOf } from "@/lib/preview";
import { byRating, sortChoices } from "@/lib/sorts";
import { ambientOf, titleKey, tonedClass, toneStyle } from "@/lib/titles";
import { getQueryClient, orNotFound, trpc } from "@/trpc/server";

type Props = PageProps<"/lists/[id]">;

const LIST_SORT_LABELS = {
  custom: "Custom order",
  year: "Release year",
  rating: "Your rating",
  title: "A to Z",
};
const LIST_SORTS = ["custom", "year", "rating", "lowest", "title"] as const;
type ListSort = (typeof LIST_SORTS)[number];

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
  const [list, { type, sort, show }] = await Promise.all([getList(params), searchParams]);
  const marks = await getMarks(list.items.map((item) => item.mediaId));
  const lead = list.items[0];
  const held = MEDIA_TYPES.filter((medium) => list.items.some((item) => item.type === medium));
  const only = isMediaType(type) && held.includes(type) ? type : undefined;
  const chosenSort = LIST_SORTS.find((option) => option === sort) ?? "custom";
  const numbered = list.items.map((item, index) => ({ ...item, place: index + 1 }));
  const filtered = only ? numbered.filter((item) => item.type === only) : numbered;
  const sorted = [...filtered].sort((a, b) => {
    const byTitle = a.title.localeCompare(b.title);
    if (chosenSort === "custom") return a.place - b.place;
    if (chosenSort === "title") return byTitle;
    if (chosenSort === "year") return (b.releaseYear ?? 0) - (a.releaseYear ?? 0) || byTitle;
    return (
      byRating(chosenSort, marks.rating.get(a.mediaId), marks.rating.get(b.mediaId)) || byTitle
    );
  });
  const limit = shownFrom(show) ?? SHOW_STEP;
  const shown = sorted.slice(0, limit);
  const finishedCount = list.items.filter(
    (item) => marks.status.get(item.mediaId) === "finished",
  ).length;
  const canReorder = list.isOwner && !only && chosenSort === "custom" && list.items.length > 1;
  const pathWith = (choice: { type?: MediaType; sort?: ListSort; show?: number }) => {
    const query = new URLSearchParams();
    if (choice.type) query.set("type", choice.type);
    if (choice.sort && choice.sort !== "custom") query.set("sort", choice.sort);
    if (choice.show) query.set("show", String(choice.show));
    return query.size > 0 ? `/lists/${list.id}?${query}` : `/lists/${list.id}`;
  };

  const rows = shown.map((item, index) => ({
    mediaId: item.mediaId,
    title: item.title,
    place: chosenSort === "custom" ? item.place : index + 1,
    about: (
      <>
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
            <span>{item.releaseYear ?? "TBA"}</span>
          </div>
        </div>
      </>
    ),
    actions: (
      <>
        <Score value={marks.rating.get(item.mediaId)} />
        <StatusMenu
          mediaId={item.mediaId}
          type={item.type}
          title={item.title}
          releaseDate={item.releaseDate}
          releaseYear={item.releaseYear}
          status={marks.status.get(item.mediaId)}
          variant="button"
        />
        {list.isOwner && (
          <RemoveListItemButton listId={list.id} mediaId={item.mediaId} title={item.title} />
        )}
      </>
    ),
  }));

  return (
    <>
      <Ambient src={lead ? ambientOf(lead) : null} tone={lead} />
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
                size={28}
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
              {!list.isOwner && (
                <ReportButton about={{ subject: "list", listId: list.id, name: list.name }} />
              )}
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

        {held.length > 1 && (
          <LinkTabs
            label="Filter by medium"
            className="section--tight"
            choices={[
              {
                href: pathWith({ sort: chosenSort }),
                label: "Everything",
                count: list.items.length,
                current: !only,
              },
              ...held.map((medium) => ({
                href: pathWith({ type: medium, sort: chosenSort }),
                label: MEDIA[medium].label,
                count: list.items.filter((item) => item.type === medium).length,
                current: medium === only,
                icon: MEDIA[medium].icon,
                iconClassName: `c-${medium}`,
              })),
            ]}
          />
        )}
        {list.items.length > 1 && (
          <div className="toolbar">
            <div className="toolbar__group ml-auto">
              <SortMenu
                {...sortChoices(LIST_SORT_LABELS, chosenSort, (to) =>
                  pathWith({ type: only, sort: to }),
                )}
              />
            </div>
          </div>
        )}
        {list.items.length === 0 ? (
          <div className="empty">
            <h2 className="d3">This list is empty</h2>
          </div>
        ) : canReorder ? (
          <ReorderRows
            listId={list.id}
            rows={rows}
            rest={sorted.slice(limit).map((item) => item.mediaId)}
          />
        ) : (
          <ol className="list-rows">
            {rows.map((row) => (
              <li key={row.mediaId} className="rank">
                <span className="rank__n">{row.place}</span>
                {row.about}
                <div className="row__end">{row.actions}</div>
              </li>
            ))}
          </ol>
        )}
        {sorted.length > limit && (
          <ShowMore href={pathWith({ type: only, sort: chosenSort, show: limit + SHOW_STEP })} />
        )}
      </div>
    </>
  );
}
