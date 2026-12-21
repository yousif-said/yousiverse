import { cn } from "cn";
import { Medium } from "@/components/media/medium";
import { StatusMenu } from "@/components/media/status-menu";
import { TitleRow } from "@/components/media/title-row";
import { type CalendarDay as Day, dayOfMonth, entryDetail, shortWeekday } from "@/lib/calendar";
import { isUnreleased, untilLabel } from "@/lib/days";
import type { LibraryStatus } from "@/lib/library";

type Props = {
  day: Day;
  today: string;
  statuses: Map<string, LibraryStatus>;
  ratings: Map<string, number>;
};

export function CalendarDay({ day, today, statuses, ratings }: Props) {
  const isToday = day.date === today;
  return (
    <div className={cn("day", isToday && "today")} id={`day-${day.date}`}>
      <div className="day__date">
        <span>{isToday ? "Today" : shortWeekday(day.date)}</span>
        <b>{dayOfMonth(day.date)}</b>
      </div>
      <div className="day__list">
        {day.entries.map((entry) => {
          const { title } = entry;
          const status = statuses.get(title.mediaId);
          return (
            <TitleRow
              key={title.mediaId}
              title={title}
              className="rel"
              sub={
                <>
                  <Medium type={title.type} />
                  <span>{entryDetail(entry)}</span>
                </>
              }
              end={
                <>
                  <span className="chip chip--line">{untilLabel(day.date, today)}</span>
                  <StatusMenu
                    mediaId={title.mediaId}
                    type={title.type}
                    title={title.title}
                    status={status}
                    rating={ratings.get(title.mediaId) ?? null}
                    unreleased={title.type !== "tv" && isUnreleased(day.date, today)}
                    variant="button"
                  />
                </>
              }
            />
          );
        })}
      </div>
    </div>
  );
}
