import { useState } from "react";

export function useTicks(held: string[]) {
  const [ticked, setTicked] = useState(held);

  const stored = held.join(" ");
  const [seen, setSeen] = useState(stored);
  if (seen !== stored) {
    setSeen(stored);
    setTicked(held);
  }

  return {
    isTicked: (id: string) => ticked.includes(id),
    tick: (id: string, on: boolean) =>
      setTicked((current) => (on ? [...current, id] : current.filter((other) => other !== id))),

    reset: () => setTicked(held),
    added: ticked.filter((id) => !held.includes(id)),
    removed: held.filter((id) => !ticked.includes(id)),
  };
}
