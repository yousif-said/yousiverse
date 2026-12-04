"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

type Person = { username: string; name: string; picture: string | null };

/** The people the viewer has blocked, each with the way to let them back in. */
export function BlockedPeople({ people }: { people: Person[] }) {
  const trpc = useTRPC();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const unblock = useMutation(trpc.safety.unblock.mutationOptions());

  async function lift(person: Person) {
    setFailed(false);
    try {
      await unblock.mutateAsync({ username: person.username });
    } catch {
      setFailed(true);
      return;
    }
    toast(`Unblocked ${person.name}`);
    router.refresh();
  }

  if (people.length === 0) return <p className="dim">You have not blocked anyone.</p>;
  return (
    <>
      <ul>
        {people.map((person) => (
          <li key={person.username} className="person">
            <Avatar
              username={person.username}
              name={person.name}
              picture={person.picture}
              size={32}
            />
            <div>
              <b>{person.name}</b> <span>@{person.username}</span>
            </div>
            <button
              type="button"
              className="btn btn--soft btn--sm"
              disabled={unblock.isPending}
              onClick={() => lift(person)}
            >
              Unblock
              <span className="sr-only"> {person.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {failed && (
        <p className="error" role="alert">
          That did not go through. Try again in a moment.
        </p>
      )}
    </>
  );
}
