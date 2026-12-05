import { useQuery } from "@tanstack/react-query";
import { formatRating, SHELF_ORDER, STATUS_LABELS } from "@yousiverse/api/words";
import { useRouter } from "expo-router";
import { Button } from "@/components/button";
import { Screen } from "@/components/screen";
import { Section } from "@/components/section";
import { Empty, Failed, Loading } from "@/components/states";
import { Text } from "@/components/text";
import { TitleRow } from "@/components/title-row";
import { useTRPC } from "@/lib/api";

/** The signed-in person's library, by status: under way, next, then done. */
export default function Library() {
  const trpc = useTRPC();
  const router = useRouter();
  const library = useQuery(trpc.library.list.queryOptions());

  if (library.isPending) return <Loading />;
  if (library.isError) {
    return <Failed message="Your library could not be loaded." onRetry={() => library.refetch()} />;
  }

  const { entries, counts, more } = library.data;
  const countOf = (status: (typeof SHELF_ORDER)[number]) =>
    counts.filter((row) => row.status === status).reduce((sum, row) => sum + row.count, 0);

  return (
    <Screen title="Library" refreshing={library.isRefetching} onRefresh={() => library.refetch()}>
      {entries.length === 0 ? (
        <Empty title="Your library is empty.">
          <Button label="Find a title" kind="primary" onPress={() => router.navigate("/search")} />
        </Empty>
      ) : (
        SHELF_ORDER.map((status) => {
          const shelf = entries.filter((entry) => entry.status === status);
          if (shelf.length === 0) return null;
          return (
            <Section key={status} title={STATUS_LABELS[status]} count={countOf(status)}>
              {shelf.map((entry) => (
                <TitleRow
                  key={entry.mediaId}
                  title={entry}
                  note={
                    entry.rating != null && (
                      <Text kind="mono" tone="fg2">
                        Rated {formatRating(entry.rating)}
                      </Text>
                    )
                  }
                />
              ))}
              {more.includes(status) && (
                <Text kind="small" tone="fg3" style={{ paddingTop: 8 }}>
                  The rest are on the web for now.
                </Text>
              )}
            </Section>
          );
        })
      )}
    </Screen>
  );
}
