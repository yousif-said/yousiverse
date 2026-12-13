import { greeting, longDay } from "@/lib/home";

export function Hello({ name, today }: { name: string; today: string }) {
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
