import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Button } from "@/components/button";
import { Screen } from "@/components/screen";
import { Section } from "@/components/section";
import { Empty, Failed, Loading } from "@/components/states";
import { Text } from "@/components/text";
import { TitleRow } from "@/components/title-row";
import { useTRPC } from "@/lib/api";

const shortDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
/** A calendar date (YYYY-MM-DD), not shifted into the phone's time zone. */
const formatDate = (isoDate: string) => shortDate.format(new Date(`${isoDate}T00:00:00Z`));

/** Home: what to pick back up, and what is coming for the titles in the library. */
export default function Home() {
  const trpc = useTRPC();
  const router = useRouter();
  const summary = useQuery(trpc.home.summary.queryOptions());

  if (summary.isPending) return <Loading />;
  if (summary.isError) {
    return <Failed message="Home could not be loaded." onRetry={() => summary.refetch()} />;
  }

  const { inProgress, comingUp, librarySize } = summary.data;
  const underWay = inProgress.lead ? [inProgress.lead, ...inProgress.others] : [];
  return (
    <Screen title="Home" refreshing={summary.isRefetching} onRefresh={() => summary.refetch()}>
      {librarySize === 0 ? (
        <Empty title="Your library is empty.">
          <Text tone="fg2" style={{ textAlign: "center" }}>
            Add what you are watching, playing, and reading.
          </Text>
          <Button label="Find a title" kind="primary" onPress={() => router.navigate("/search")} />
        </Empty>
      ) : (
        <>
          <Section title="In progress" count={inProgress.total}>
            {underWay.length === 0 ? (
              <Text tone="fg2">Nothing in progress.</Text>
            ) : (
              underWay.map((title) => (
                <TitleRow
                  key={title.mediaId}
                  title={title}
                  note={
                    title.progress && (
                      <Text kind="mono" tone="fg2">
                        {title.progress.watched} of {title.progress.total} episodes
                      </Text>
                    )
                  }
                />
              ))
            )}
          </Section>
          {comingUp.length > 0 && (
            <Section title="Coming up">
              {comingUp.map((entry) => (
                <TitleRow
                  key={entry.title.mediaId}
                  title={entry.title}
                  note={
                    <Text kind="mono" tone="fg2">
                      {formatDate(entry.date)}
                      {entry.kind === "episode" &&
                        ` · S${entry.seasonNumber} E${entry.episodeNumber}`}
                    </Text>
                  }
                />
              ))}
            </Section>
          )}
        </>
      )}
    </Screen>
  );
}
