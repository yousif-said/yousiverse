import { genreSlug } from "@yousiverse/api/words";
import { cn } from "cn";
import type { Metadata } from "next";
import Link from "next/link";
import { Thumb } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { Score } from "@/components/media/score";
import { MemberName } from "@/components/member-name";
import { AddListTitles } from "@/components/together/add-found";
import { CopyLinkButton } from "@/components/together/copy-link-button";
import { ListDialog } from "@/components/together/list-dialog";
import { RemoveListItemButton } from "@/components/together/list-item-controls";
import { Ambient } from "@/components/ui/ambient";
import { Avatar } from "@/components/ui/avatar";
import { GenreFilter, genreNamed, genresIn } from "@/components/ui/genre-filter";
import { Icon } from "@/components/ui/icon";
import { LinkSegmented } from "@/components/ui/link-tabs";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { VisibilityChip } from "@/components/ui/visibility-chip";
import { pluralize } from "@/lib/format";
import { getMarks } from "@/lib/marks";
import { isMediaType, MEDIA, MEDIA_TYPES, type MediaType, mediaPath } from "@/lib/media";
import { previewOf } from "@/lib/preview";
import { ambientOf, titleKey, tonedClass, toneStyle } from "@/lib/titles";
import { getQueryClient, orNotFound, trpc } from "@/trpc/server";

type Props = PageProps<"/lists/[id]">;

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
  const [list, { type, genre: genreAsked }] = await Promise.all([getList(params), searchParams]);
  const marks = await getMarks(list.items.map((item) => item.mediaId));
  const lead = list.items[0];
  // A list of more than one medium can be narrowed to one. A title keeps its place's number.
  const held = MEDIA_TYPES.filter((medium) => list.items.some((item) => item.type === medium));
  const only = isMediaType(type) && held.includes(type) ? type : undefined;
  const numbered = list.items.map((item, index) => ({ ...item, place: index + 1 }));
  const genres = genresIn(list.items);
  const genre = genreNamed(genres, typeof genreAsked === "string" ? genreAsked : undefined);
  const shown = numbered.filter(
    (item) =>
      (!only || item.type === only) && (!genre || item.genres.some((each) => each === genre)),
  );
  const itemsOf = (medium?: MediaType, ofGenre = genre && genreSlug(genre)) => {
    const asked = new URLSearchParams();
    if (medium) asked.set("type", medium);
    if (ofGenre) asked.set("genre", ofGenre);
    return asked.size > 0 ? `/lists/${list.id}?${asked}` : `/lists/${list.id}`;
  };

  return (
    <>
      <Ambient src={lead ? ambientOf(lead) : null} />
      <div className={cn("page page--narrow", tonedClass(lead))} style={toneStyle(lead)}>
        <Crumb href="/lists">Lists</Crumb>
        <PageHeader
          size="item"
          title={list.name}
          eyebrow={
            list.mediaTypes.length > 0 && (
              <div className="tile__meta">
                {list.mediaTypes.map((type) => (
                  <span key={type} className={`med med--${type}`}>
                    <Icon name={MEDIA[type].icon} size="sm" />
                    {MEDIA[type].label}
                  </span>
                ))}
              </div>
            )
          }
          actions={
            list.isOwner && (
              <>
                <AddListTitles
                  listId={list.id}
                  types={list.mediaTypes}
                  added={list.items.map(titleKey)}
                />
                <CopyLinkButton path={`/lists/${list.id}`}>
                  <Icon name="link" />
                  Copy link
                </CopyLinkButton>
                <ListDialog
                  list={{
                    id: list.id,
                    name: list.name,
                    description: list.description,
                    visibility: list.visibility,
                    mediaTypes: list.mediaTypes,
                  }}
                />
              </>
            )
          }
        >
          {list.description && <p className="lede whitespace-pre-line">{list.description}</p>}
          <div className="tile__meta">
            <Avatar
              username={list.owner}
              name={list.ownerName}
              picture={list.ownerPicture}
              size={26}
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
        </PageHeader>

        {(held.length > 1 || genres.length > 1) && (
          <div className="toolbar toolbar--first">
            {held.length > 1 && (
              <LinkSegmented
                small
                label="Filter titles by medium"
                choices={[
                  { href: itemsOf(), label: "Everything", current: !only },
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
            <GenreFilter
              genres={genres}
              chosen={genre && genreSlug(genre)}
              hrefFor={(to) => itemsOf(only, to ?? "")}
            />
          </div>
        )}
        {list.items.length === 0 ? (
          <div className="empty">
            <h2 className="d3">This list is empty.</h2>
          </div>
        ) : shown.length === 0 ? (
          <div className="empty">
            <p>Nothing on this list matches these filters.</p>
            <Link className="btn btn--soft btn--sm" href={`/lists/${list.id}`} scroll={false}>
              Show the whole list
            </Link>
          </div>
        ) : (
          <ol>
            {shown.map((item) => (
              <li key={item.mediaId} className="rank">
                <span className="rank__n">{item.place}</span>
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
                  </div>
                </div>
                <div className="row__end">
                  <Score value={marks.rating.get(item.mediaId)} />
                  {list.isOwner && (
                    <RemoveListItemButton
                      listId={list.id}
                      mediaId={item.mediaId}
                      title={item.title}
                    />
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </>
  );
}
