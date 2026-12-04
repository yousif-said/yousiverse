import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarDay } from "@/components/find/calendar-day";
import { MonthGrid } from "@/components/find/month-grid";
import { CalendarSkeleton } from "@/components/states/page-skeletons";
import { LinkTabs } from "@/components/ui/link-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { byWeek, calendarPath, monthGrids, spanLabel } from "@/lib/calendar";
import { getMarks } from "@/lib/marks";
import { isMediaType, MEDIA, type MediaType } from "@/lib/media";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = {
  title: "Calendar",
  description: "Movies, games, and episodes coming out in the next 90 days.",
};

// Books have no release dates at their source, so the calendar never lists any.
const CALENDAR_TYPES = ["movie", "tv", "game"] as const;

export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  await requireSession("/calendar");
  const params = await searchParams;
  const type = isMediaType(params.type) && params.type !== "book" ? params.type : undefined;
  return (
    <Suspense fallback={<CalendarSkeleton />}>
      <Calendar type={type} />
    </Suspense>
  );
}

/** What is coming up among the titles in the person's library. */
async function Calendar({ type }: { type: Exclude<MediaType, "book"> | undefined }) {
  const { today, until, entries, counts } = await getQueryClient().fetchQuery(
    trpc.calendar.upcoming.queryOptions({ scope: "library", type }),
  );
  const marks = await getMarks(entries.map((entry) => entry.title.mediaId));
  const weeks = byWeek(entries, today);
  const byDay = new Map(weeks.flatMap(({ days }) => days.map((day) => [day.date, day.entries])));

  return (
    <div className="page">
      <PageHeader title="Calendar" lede="The next 90 days from your library. US dates." />
      <LinkTabs
        label="Filter by type"
        choices={[
          {
            href: calendarPath(),
            label: "Everything",
            current: !type,
            count: counts.movie + counts.tv + counts.game,
          },
          ...CALENDAR_TYPES.map((option) => ({
            href: calendarPath(option),
            label: MEDIA[option].label,
            current: option === type,
            count: counts[option],
            icon: MEDIA[option].icon,
            iconClassName: `c-${option}`,
          })),
        ]}
      />

      <div className="cal section--tight">
        <div>
          {entries.length === 0 && (
            <div className="empty">
              <p>Nothing in your library has a date in the next 90 days</p>
            </div>
          )}
          {weeks.map(({ name, days }) => (
            <section key={name} className="cal__week" aria-labelledby={`week-${days[0]?.date}`}>
              <div className="cal__weekhead">
                <h2 className="d3" id={`week-${days[0]?.date}`}>
                  {name}
                </h2>
                <span className="hint mono">{spanLabel(days)}</span>
              </div>
              {days.map((day) => (
                <CalendarDay key={day.date} day={day} today={today} statuses={marks.status} />
              ))}
            </section>
          ))}
        </div>
        <aside className="cal__aside" aria-label="Months">
          {monthGrids(today, until).map((month) => (
            <MonthGrid
              key={`${month.year}-${month.name}`}
              month={month}
              byDay={byDay}
              today={today}
              until={until}
            />
          ))}
        </aside>
      </div>
    </div>
  );
}
