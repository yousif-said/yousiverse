import { useQuery } from "@tanstack/react-query";
import { Screen } from "@/components/screen";
import { Section } from "@/components/section";
import { Empty, Failed, Loading } from "@/components/states";
import { Text } from "@/components/text";
import { TitleRow } from "@/components/title-row";
import { useTRPC } from "@/lib/api";
import { byDay, entryDetail } from "@/lib/calendar";
import { dayHeading } from "@/lib/days";

export default function Calendar() {
  const trpc = useTRPC();
  const upcoming = useQuery(trpc.calendar.upcoming.queryOptions({ scope: "library" }));
  if (upcoming.isPending) return <Loading />;
  if (upcoming.isError) {
    return <Failed message="Couldn't load your calendar" onRetry={() => upcoming.refetch()} />;
  }
  const { entries, today } = upcoming.data;
  return (
    <Screen title="Calendar" pushed onRefresh={upcoming.refetch}>
      <Text tone="fg2">Next 90 days from your library (US dates)</Text>
      {entries.length === 0 && <Empty title="No upcoming releases in the next 90 days" />}
      {byDay(entries).map((day) => (
        <Section key={day.date} title={dayHeading(day.date, today)}>
          {day.entries.map((entry) => (
            <TitleRow key={entry.title.mediaId} title={entry.title} note={entryDetail(entry)} />
          ))}
        </Section>
      ))}
    </Screen>
  );
}
