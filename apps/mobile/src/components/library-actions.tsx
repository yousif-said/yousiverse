import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { RouterOutputs } from "@yousiverse/api";
import {
  formatRating,
  LIBRARY_STATUSES,
  questionBefore,
  statusLabel,
  VISIBILITY_LABELS,
} from "@yousiverse/api/words";
import { useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import { messageOf, useTRPC } from "@/lib/api";
import { confirmAction } from "@/lib/confirm";
import type { LibraryStatus, MediaType, Visibility } from "@/lib/titles";
import { Button } from "./button";
import { Field } from "./field";
import { RatingControl } from "./rating-control";
import { Sheet } from "./sheet";
import { Text } from "./text";

const VISIBILITIES = Object.keys(VISIBILITY_LABELS) as Visibility[];
const MAX_REVIEW_LENGTH = 10_000;

type Removed = NonNullable<RouterOutputs["library"]["remove"]>;
/** The two statuses a title can be rated and reviewed in. */
type Verdictable = Extract<LibraryStatus, "finished" | "dropped">;
/** `next` is the status waiting on the rating; without one, only the rating changes. */
type Rating = { next: Verdictable | null; value: number | null; review: string };
type Notice = { words: string; removed: Removed | null };

type Props = {
  mediaId: string;
  type: MediaType;
  /** Not out yet, or nobody has given it a date: it can only be wanted. */
  awaited: boolean;
};

export function LibraryActions({ mediaId, type, awaited }: Props) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [rating, setRating] = useState<Rating | null>(null);
  // Held with the rating, in the one sheet: iOS will not open a second while the first is closing.
  const [firstSave, setFirstSave] = useState<{ goOn: () => void } | null>(null);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const shell = useQuery(trpc.home.shell.queryOptions());
  const entry = useQuery(trpc.library.entry.queryOptions({ mediaId }));
  const mine = useQuery(trpc.ratings.mine.queryOptions({ mediaIds: [mediaId] }));
  const status = entry.data?.status ?? null;
  const rated = mine.data?.[0]?.value ?? null;

  const save = useMutation(trpc.library.save.mutationOptions());
  const remove = useMutation(trpc.library.remove.mutationOptions());
  const restore = useMutation(trpc.library.restore.mutationOptions());
  const saveRating = useMutation(trpc.ratings.save.mutationOptions());
  const clearRating = useMutation(trpc.ratings.remove.mutationOptions());
  const saveReview = useMutation(trpc.reviews.save.mutationOptions());
  const setVisibility = useMutation(trpc.profiles.setDefaultVisibility.mutationOptions());

  const refresh = () =>
    Promise.all(
      [
        trpc.home.summary,
        trpc.library,
        trpc.ratings,
        trpc.catalog.search,
        trpc.discover.shelf,
        trpc.lists.get,
      ].map((changed) => queryClient.invalidateQueries(changed.pathFilter())),
    );

  /** Runs one change at a time, and says so when it fails. */
  async function attempt(change: () => Promise<Notice | null>, otherwise: string) {
    if (working) return;
    setWorking(true);
    setProblem(null);
    setNotice(null);
    try {
      const done = await change();
      if (!done) return;
      setRating(null);
      setNotice(done);
      AccessibilityInfo.announceForAccessibility(done.words);
      await refresh();
    } catch (error) {
      setProblem(messageOf(error, otherwise));
    } finally {
      setWorking(false);
    }
  }

  const afterFirstSave = (goOn: () => void) => {
    if (shell.data?.defaultVisibility == null) setFirstSave({ goOn });
    else goOn();
  };

  async function verdictIfAgreed(next: LibraryStatus | null) {
    if (!status) return { rated: false };
    const verdict = await queryClient.fetchQuery({
      ...trpc.library.verdict.queryOptions({ mediaId }),
      staleTime: 0,
    });
    const question = questionBefore(status, next, type, verdict);
    return question && !(await confirmAction(question)) ? null : verdict;
  }

  const saveStatus = (next: LibraryStatus) =>
    attempt(async () => {
      const { removed } = await save.mutateAsync({ mediaId, status: next, deleteVerdict: true });
      const lost = removed && (removed.rating !== null || removed.review) ? removed : null;
      return { words: statusLabel(next, type), removed: lost };
    }, "Couldn't update your library. Try again.");

  async function choose(next: LibraryStatus) {
    if (next === status) return takeOut();
    let agreed = false;
    await attempt(async () => {
      const verdict = await verdictIfAgreed(next);
      if (!verdict) return null;
      if ((next === "finished" || next === "dropped") && !verdict.rated) {
        setRating({ next, value: null, review: "" });
      } else agreed = true;
      return null;
    }, "Couldn't update your library. Try again.");
    if (agreed) afterFirstSave(() => void saveStatus(next));
  }

  const takeOut = () =>
    attempt(async () => {
      if (!(await verdictIfAgreed(null))) return null;
      const removed = await remove.mutateAsync({ mediaId, deleteVerdict: true });
      return { words: "Removed from your library", removed };
    }, "Couldn't remove it. Try again.");

  const putBack = (removed: Removed) =>
    attempt(async () => {
      await restore.mutateAsync({ ...removed, mediaId });
      return { words: "Back in your library", removed: null };
    }, "Couldn't put it back. Try again.");

  const submitRating = ({ next, value, review }: Rating) =>
    attempt(async () => {
      const words = review.trim();
      if (next) await save.mutateAsync({ mediaId, status: next, rating: value ?? undefined });
      else if (value !== null) await saveRating.mutateAsync({ target: { mediaId }, value });
      if (words) await saveReview.mutateAsync({ target: { mediaId }, body: words });
      const saved = [
        next && statusLabel(next, type),
        value !== null && `Rated ${formatRating(value)}`,
        words && "Review posted",
      ].filter(Boolean);
      return { words: saved.join(" · "), removed: null };
    }, "Couldn't save. Try again.");

  const clear = () =>
    attempt(async () => {
      await clearRating.mutateAsync({ target: { mediaId } });
      return { words: "Rating cleared", removed: null };
    }, "Couldn't clear your rating. Try again.");

  async function chooseVisibility(visibility: Visibility, goOn: () => void) {
    setProblem(null);
    try {
      await setVisibility.mutateAsync({ visibility });
    } catch {
      setProblem("Couldn't save. Try again.");
      return;
    }
    await queryClient.invalidateQueries(trpc.home.shell.queryFilter());
    setFirstSave(null);
    goOn();
  }

  const close = () => {
    setProblem(null);
    if (firstSave) setFirstSave(null);
    else setRating(null);
  };

  const offered = LIBRARY_STATUSES.filter(
    (option) => !awaited || option === "want" || option === status,
  );
  const optional = rating?.next === "dropped";
  const unrated =
    rating !== null && rating.value === null && (!optional || rating.review.trim() !== "");
  const willFinish = rating?.next === null && status !== "finished" && status !== "dropped";
  const finished = statusLabel("finished", type).toLowerCase();
  const sheet = firstSave
    ? {
        title: "Default privacy",
        description:
          "This is your default setting for your library, reviews, and lists. Change anytime in Settings, under Privacy.",
      }
    : optional
      ? { title: "Rate it anyway?", description: "A rating and a review are both optional" }
      : rating?.next
        ? { title: `Rate to mark as ${finished}` }
        : {
            title: "Your rating",
            description: willFinish ? `Saving marks it ${finished}` : undefined,
          };
  const trouble = problem && (
    <Text kind="small" tone="warn" accessibilityRole="alert">
      {problem}
    </Text>
  );

  return (
    <View style={styles.actions}>
      <View
        style={styles.statuses}
        accessibilityRole="radiogroup"
        accessibilityLabel="In your library"
      >
        {offered.map((option) => (
          <View key={option} style={styles.status}>
            <Button
              label={statusLabel(option, type)}
              selected={status === option}
              disabled={working || entry.isPending}
              onPress={() => void choose(option)}
            />
          </View>
        ))}
      </View>
      {!awaited && (
        <Button
          label={rated === null ? "Rate it" : `Your rating: ${formatRating(rated)}`}
          disabled={working || mine.isPending}
          onPress={() => {
            setNotice(null);
            setRating({ next: null, value: rated, review: "" });
          }}
        />
      )}
      {status && (
        <Button label="Remove from library" disabled={working} onPress={() => void takeOut()} />
      )}
      {notice && (
        <View style={styles.notice}>
          <Text kind="small" tone="fg2" style={styles.noticeWords}>
            {notice.words}
          </Text>
          {notice.removed && (
            <Button
              label="Undo"
              disabled={working}
              onPress={() => notice.removed && void putBack(notice.removed)}
            />
          )}
        </View>
      )}
      {!rating && !firstSave && trouble}

      <Sheet open={rating !== null || firstSave !== null} onClose={close} {...sheet}>
        {firstSave ? (
          <>
            {VISIBILITIES.map((visibility) => (
              <Button
                key={visibility}
                label={VISIBILITY_LABELS[visibility]}
                busy={setVisibility.isPending && setVisibility.variables?.visibility === visibility}
                disabled={setVisibility.isPending}
                onPress={() => void chooseVisibility(visibility, firstSave.goOn)}
              />
            ))}
            {trouble}
            <Button label="Cancel" disabled={setVisibility.isPending} onPress={close} />
          </>
        ) : (
          rating && (
            <>
              <RatingControl
                value={rating.value}
                onChange={(value) => setRating({ ...rating, value })}
              />
              {rating.next && (
                <Field
                  label="Review (optional)"
                  value={rating.review}
                  onChangeText={(review) => setRating({ ...rating, review })}
                  maxLength={MAX_REVIEW_LENGTH}
                  multiline
                  hint={optional && unrated ? "Rate it to post a review" : undefined}
                />
              )}
              {trouble}
              <View style={styles.ends}>
                {!rating.next && rated !== null && status !== "finished" && (
                  <Button label="Clear" disabled={working} onPress={() => void clear()} />
                )}
                <Button label="Cancel" onPress={close} />
                <Button
                  label="Save"
                  kind="primary"
                  busy={working}
                  disabled={unrated}
                  onPress={() => afterFirstSave(() => void submitRating(rating))}
                />
              </View>
            </>
          )
        )}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 10 },
  statuses: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  status: { flexGrow: 1, flexBasis: "45%" },
  notice: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
  noticeWords: { flex: 1 },
  ends: { flexDirection: "row", justifyContent: "flex-end", gap: 10 },
});
