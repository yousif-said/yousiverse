import { describe, expect, it } from "vitest";
import { questionBefore } from "./leaving";

const nothing = { rated: false, review: null };
const rated = { rated: true, review: null };
const reviewed = { rated: true, review: { replies: 0 } };

describe("questionBefore", () => {
  it("says the rating and review go when a finished title is moved back or removed", () => {
    expect(questionBefore("finished", "want", "movie", reviewed)).toEqual({
      title: "Change to “Want to watch”?",
      body: "Your rating and review will be deleted too.",
      confirm: "Change",
    });
    expect(questionBefore("finished", null, "movie", reviewed)?.body).toBe(
      "Your rating and review will be deleted too.",
    );
    expect(questionBefore("finished", "want", "book", rated)?.body).toBe(
      "Your rating will be deleted too.",
    );
  });

  it("says when replies go with the review", () => {
    const answered = { rated: true, review: { replies: 2 } };
    expect(questionBefore("finished", null, "game", answered)?.body).toBe(
      "Your rating and review will be deleted too, along with its replies.",
    );
  });

  it("asks before a finished title becomes one they didn't finish, and says what stays", () => {
    expect(questionBefore("finished", "dropped", "tv", reviewed)?.body).toBe(
      "Your rating and review will stay.",
    );
  });

  it("says the rating and review stay when a finished title is gone back to", () => {
    expect(questionBefore("finished", "in_progress", "book", reviewed)).toEqual({
      title: "Change to “Reading”?",
      body: "Your rating and review will stay.",
      confirm: "Change",
    });
    expect(questionBefore("dropped", "in_progress", "movie", rated)).toBeNull();
  });

  it("treats a rated title they didn't finish the same way", () => {
    expect(questionBefore("dropped", "want", "movie", rated)?.body).toBe(
      "Your rating will be deleted too.",
    );
    expect(questionBefore("dropped", "finished", "movie", rated)).toBeNull();
    expect(questionBefore("dropped", null, "movie", nothing)).toBeNull();
  });

  it("asks nothing when there is nothing to lose", () => {
    expect(questionBefore("want", "in_progress", "movie", nothing)).toBeNull();
    expect(questionBefore("want", null, "movie", nothing)).toBeNull();
    expect(questionBefore(null, "want", "movie", nothing)).toBeNull();
  });
});
