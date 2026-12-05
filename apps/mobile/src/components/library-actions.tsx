import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  formatRating,
  LIBRARY_STATUSES,
  statusLabel,
  VISIBILITY_LABELS,
} from "@yousiverse/api/words";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { messageOf, useTRPC } from "@/lib/api";
import type { LibraryStatus, MediaType, Visibility } from "@/lib/titles";
import { Button } from "./button";
import { RatingControl } from "./rating-control";
import { Sheet } from "./sheet";
import { Text } from "./text";

const VISIBILITIES = Object.keys(VISIBILITY_LABELS) as Visibility[];
/** Where the rating starts for a title not rated before: 7. */
const FIRST_RATING = 28;

type Asking =
  | { kind: "nothing" }
  /** Finishing and rating are one act, so "finished" opens the rating first. */
  | { kind: "rating"; value: number }
  /** Asked once, before the first thing a person saves. */
  | { kind: "visibility"; save: () => void };

/**
 * A title's place in the signed-in person's library: its status, and their rating. Nothing set
 * by moving the rating is stored until Save is pressed.
 */
export function LibraryActions({ mediaId, type }: { mediaId: string; type: MediaType }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState<Asking>({ kind: "nothing" });
  const [problem, setProblem] = useState<string | null>(null);

  const shell = useQuery(trpc.home.shell.queryOptions());
  const entry = useQuery(trpc.library.entry.queryOptions({ mediaId }));
  const mine = useQuery(trpc.ratings.mine.queryOptions({ mediaIds: [mediaId] }));
  const rating = mine.data?.[0]?.value ?? null;

  const saved = async () => {
    setAsking({ kind: "nothing" });
    setProblem(null);
    // A save changes Home, the library, and this title's own answers.
    await queryClient.invalidateQueries();
  };
  const failed = (error: unknown) =>
    setProblem(messageOf(error, "That could not be saved. Try again in a moment."));

  const saveStatus = useMutation(
    trpc.library.save.mutationOptions({ onSuccess: saved, onError: failed }),
  );
  const saveRating = useMutation(
    trpc.ratings.save.mutationOptions({ onSuccess: saved, onError: failed }),
  );
  const setVisibility = useMutation(
    trpc.profiles.setDefaultVisibility.mutationOptions({ onError: failed }),
  );
  const busy = saveStatus.isPending || saveRating.isPending || setVisibility.isPending;

  /** Runs a save, asking first who should see what they add if they have never said. */
  const afterAsking = (save: () => void) => {
    if (shell.data?.defaultVisibility == null) setAsking({ kind: "visibility", save });
    else save();
  };

  const choose = (status: LibraryStatus) => {
    setProblem(null);
    if (status === "finished" && rating == null) {
      setAsking({ kind: "rating", value: FIRST_RATING });
      return;
    }
    afterAsking(() => saveStatus.mutate({ mediaId, status }));
  };

  const status = entry.data?.status ?? null;
  return (
    <View style={styles.actions}>
      <View
        style={styles.statuses}
        accessibilityRole="radiogroup"
        accessibilityLabel="In your library"
      >
        {LIBRARY_STATUSES.map((option) => (
          <View key={option} style={styles.status}>
            <Button
              label={statusLabel(option, type)}
              selected={status === option}
              disabled={busy || entry.isPending}
              onPress={() => choose(option)}
            />
          </View>
        ))}
      </View>
      <Button
        label={rating == null ? "Rate it" : `Your rating: ${formatRating(rating)}`}
        disabled={busy || mine.isPending}
        onPress={() => setAsking({ kind: "rating", value: rating ?? FIRST_RATING })}
      />
      {problem && asking.kind === "nothing" && (
        <Text kind="small" tone="warn" accessibilityRole="alert">
          {problem}
        </Text>
      )}

      <Sheet
        open={asking.kind === "rating"}
        onClose={() => setAsking({ kind: "nothing" })}
        title="Your rating"
        description={
          status === "dropped"
            ? undefined
            : `Saving marks it ${statusLabel("finished", type).toLowerCase()}.`
        }
      >
        {asking.kind === "rating" && (
          <>
            <RatingControl
              value={asking.value}
              onChange={(value) => setAsking({ kind: "rating", value })}
            />
            {problem && (
              <Text kind="small" tone="warn" accessibilityRole="alert">
                {problem}
              </Text>
            )}
            <View style={styles.ends}>
              <Button label="Cancel" onPress={() => setAsking({ kind: "nothing" })} />
              <Button
                label="Save"
                kind="primary"
                busy={busy}
                onPress={() => {
                  const { value } = asking;
                  afterAsking(() => saveRating.mutate({ target: { mediaId }, value }));
                }}
              />
            </View>
          </>
        )}
      </Sheet>

      <Sheet
        open={asking.kind === "visibility"}
        onClose={() => setAsking({ kind: "nothing" })}
        title="Who can see what you add?"
        description="Your default for your library, reviews, and lists. Change anytime in Settings, under Privacy."
      >
        {asking.kind === "visibility" &&
          VISIBILITIES.map((visibility) => (
            <Button
              key={visibility}
              label={VISIBILITY_LABELS[visibility]}
              busy={setVisibility.isPending && setVisibility.variables?.visibility === visibility}
              disabled={busy}
              onPress={() => {
                const { save } = asking;
                setVisibility.mutate(
                  { visibility },
                  {
                    onSuccess: async () => {
                      await queryClient.invalidateQueries({ queryKey: trpc.home.shell.queryKey() });
                      save();
                    },
                  },
                );
              }}
            />
          ))}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 10 },
  statuses: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  status: { flexGrow: 1, flexBasis: "45%" },
  ends: { flexDirection: "row", justifyContent: "flex-end", gap: 10 },
});
