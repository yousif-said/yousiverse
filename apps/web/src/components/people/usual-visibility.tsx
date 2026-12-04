"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/ui/toast";
import { VISIBILITY, VISIBILITY_CHOICES, type Visibility } from "@/lib/visibility";
import { useTRPC } from "@/trpc/client";

/** Who sees what the person adds from now on. Saved as soon as it is chosen. */
export function UsualVisibility({ initial }: { initial: Visibility | null }) {
  const trpc = useTRPC();
  const router = useRouter();
  const [chosen, setChosen] = useState<Visibility>(initial ?? "public");
  // The first-save question can set it too; a fresh page brings what is stored.
  const [lastKnown, setLastKnown] = useState(initial);
  if (initial !== lastKnown) {
    setLastKnown(initial);
    setChosen(initial ?? "public");
  }
  const save = useMutation(trpc.profiles.setDefaultVisibility.mutationOptions());

  async function choose(visibility: Visibility) {
    const before = chosen;
    setChosen(visibility);
    try {
      await save.mutateAsync({ visibility });
    } catch {
      setChosen(before);
      toast("That did not save. Check your connection and try again.", { failed: true });
      return;
    }
    toast(`New things are visible to: ${VISIBILITY[visibility].label.toLowerCase()}`);
    router.refresh();
  }

  return (
    <div className="field">
      <span id="usual-visibility-h">Who sees what you add</span>
      <Segmented
        labelledBy="usual-visibility-h"
        options={VISIBILITY_CHOICES}
        value={chosen}
        onChange={choose}
      />
    </div>
  );
}
