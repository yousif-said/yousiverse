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
const FIRST_RATING = 28;

type Asking =
  | { kind: "nothing" }
  | { kind: "rating"; value: number; finishing: boolean }
  | { kind: "visibility"; save: () => void };

export function LibraryActions({
  mediaId,
  type,
  unreleased = false,
}: {
  mediaId: string;
  type: MediaType;
  unreleased?: boolean;
}) {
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
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: trpc.home.summary.queryKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.library.list.queryKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.library.entry.queryKey({ mediaId }) }),
      queryClient.invalidateQueries({
        queryKey: trpc.ratings.mine.queryKey({ mediaIds: [mediaId] }),
      }),
    ]);
  };
  const failed = (error: unknown) => setProblem(messageOf(error, "Couldn't save. Try again."));

  const saveStatus = useMutation(
    trpc.library.save.mutationOptions({ onSuccess: saved, onError: failed }),
  );
  const removeStatus = useMutation(
    trpc.library.remove.mutationOptions({ onSuccess: saved, onError: failed }),
  );
  const saveRating = useMutation(
    trpc.ratings.save.mutationOptions({ onSuccess: saved, onError: failed }),
  );
  const clearRating = useMutation(
    trpc.ratings.remove.mutationOptions({ onSuccess: saved, onError: failed }),
  );
  const setVisibility = useMutation(
    trpc.profiles.setDefaultVisibility.mutationOptions({ onError: failed }),
  );
  const busy =
    saveStatus.isPending ||
    removeStatus.isPending ||
    saveRating.isPending ||
    clearRating.isPending ||
    setVisibility.isPending;

  const afterAsking = (save: () => void) => {
    if (shell.data?.defaultVisibility == null) setAsking({ kind: "visibility", save });
    else save();
  };

  const status = entry.data?.status ?? null;
  const availableStatuses = unreleased ? (["want"] as const) : LIBRARY_STATUSES;

  const choose = (option: LibraryStatus) => {
    setProblem(null);
    if (status === option) {
      removeStatus.mutate({ mediaId });
      return;
    }
    if (option === "finished" && rating == null) {
      setAsking({ kind: "rating", value: FIRST_RATING, finishing: true });
      return;
    }
    afterAsking(() => saveStatus.mutate({ mediaId, status: option }));
  };

  const ratingDescription =
    asking.kind === "rating" && status !== "finished" && (asking.finishing || status !== "dropped")
      ? `Saving marks it ${statusLabel("finished", type).toLowerCase()}`
      : undefined;

  return (
    <View style={styles.actions}>
      <View
        style={styles.statuses}
        accessibilityRole="radiogroup"
        accessibilityLabel="In your library"
      >
        {availableStatuses.map((option) => (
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
      {!unreleased && (
        <Button
          label={rating == null ? "Rate it" : `Your rating: ${formatRating(rating)}`}
          disabled={busy || mine.isPending}
          onPress={() =>
            setAsking({ kind: "rating", value: rating ?? FIRST_RATING, finishing: false })
          }
        />
      )}
      {problem && asking.kind === "nothing" && (
        <Text kind="small" tone="warn" accessibilityRole="alert">
          {problem}
        </Text>
      )}

      <Sheet
        open={asking.kind === "rating"}
        onClose={() => setAsking({ kind: "nothing" })}
        title="Your rating"
        description={ratingDescription}
      >
        {asking.kind === "rating" && (
          <>
            <RatingControl
              value={asking.value}
              onChange={(value) => setAsking({ ...asking, value })}
            />
            {problem && (
              <Text kind="small" tone="warn" accessibilityRole="alert">
                {problem}
              </Text>
            )}
            <View style={styles.ends}>
              {rating != null && status !== "finished" && (
                <Button
                  label="Clear"
                  disabled={busy}
                  onPress={() => clearRating.mutate({ target: { mediaId } })}
                />
              )}
              <Button label="Cancel" onPress={() => setAsking({ kind: "nothing" })} />
              <Button
                label="Save"
                kind="primary"
                busy={busy}
                onPress={() => {
                  const { value, finishing } = asking;
                  afterAsking(() =>
                    finishing
                      ? saveStatus.mutate({ mediaId, status: "finished", rating: value })
                      : saveRating.mutate({ target: { mediaId }, value }),
                  );
                }}
              />
            </View>
          </>
        )}
      </Sheet>

      <Sheet
        open={asking.kind === "visibility"}
        onClose={() => setAsking({ kind: "nothing" })}
        title="Default privacy"
        description="Who can see your library, reviews, and lists"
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
