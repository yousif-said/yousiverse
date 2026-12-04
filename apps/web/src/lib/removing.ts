import { confirmAction } from "@/components/ui/confirm";

/**
 * Removes something that may carry a review, which the API will not delete unasked. `run` is tried
 * as it is first, and again once the person agrees to lose the review. Answers undefined if they
 * do not, and nothing has then changed.
 */
export async function removing<Removed>(
  run: (deleteReview: boolean) => Promise<Removed>,
): Promise<Removed | undefined> {
  try {
    return await run(false);
  } catch (error) {
    if ((error as { data?: { code?: string } }).data?.code !== "CONFLICT") throw error;
  }
  const sure = await confirmAction({
    title: "Delete your review too?",
    body: "You reviewed this, so your rating and review are removed with it.",
    confirm: "Remove and delete review",
  });
  return sure ? run(true) : undefined;
}
