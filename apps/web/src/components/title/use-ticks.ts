import { useState } from "react";

/**
 * The ticks in a dialog that saves nothing until Done: what is ticked now, beside what was
 * ticked when it opened, and so what Done has to add and remove.
 */
export function useTicks(held: string[]) {
  const [ticked, setTicked] = useState(held);
  // What is stored can change behind an open or just-closed dialog, when the page catches up
  // with a save. The ticks then start again from what is stored.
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
    /** Goes back to what is stored: for a dialog being opened again. */
    reset: () => setTicked(held),
    added: ticked.filter((id) => !held.includes(id)),
    removed: held.filter((id) => !ticked.includes(id)),
  };
}
