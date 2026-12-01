import { greeting, longDay } from "@/lib/home";

/** The top of Home: the day and a greeting by name. */
export function Hello({ name, today }: { name: string; today: string }) {
  // "Good evening, Ada." The name is set in italic: the one word on the page that is theirs.
  const [salute, who] = greeting(name).split(", ");
  return (
    <header className="hello">
      <span className="label">{longDay(today)}</span>
      <h1 className="d1">
        {salute}
        {who && (
          <>
            , <em>{who}</em>
          </>
        )}
      </h1>
    </header>
  );
}
