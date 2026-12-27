import type { RouterOutputs } from "@yousiverse/api";
import type { IconName } from "@/components/ui/icon";

export type Reported = RouterOutputs["safety"]["reports"][number];
type Subject = Reported["subject"];
type Outcome = NonNullable<Reported["outcome"]>;

export const SUBJECTS: Record<Subject, { name: string; icon: IconName; removing: string }> = {
  person: { name: "User", icon: "user", removing: "" },
  picture: {
    name: "Picture",
    icon: "user",
    removing: "They go back to their initials. This can't be undone.",
  },
  review: { name: "Review", icon: "msg", removing: "This can't be undone." },
  reply: { name: "Reply", icon: "msg", removing: "This can't be undone." },
  club: {
    name: "Club",
    icon: "clubs",
    removing: "Its picks and discussions are deleted for every member. This can't be undone.",
  },
  club_picture: {
    name: "Banner",
    icon: "clubs",
    removing: "The club goes back to its own drawing. This can't be undone.",
  },
  discussion: {
    name: "Discussion",
    icon: "msg",
    removing: "Every post in it is deleted too. This can't be undone.",
  },
  post: { name: "Post", icon: "msg", removing: "This can't be undone." },
  list: { name: "List", icon: "list", removing: "This can't be undone." },
  note: {
    name: "Note",
    icon: "msg",
    removing: "The recommendation stays, without its note. This can't be undone.",
  },
};

/** What was decided, in words: "Review removed", "User suspended". */
export function outcomeLabel(subject: Subject, outcome: Outcome | null): string {
  const { name } = SUBJECTS[subject];
  if (outcome === "suspended") return "User suspended";
  if (outcome === "removed") return `${name} removed`;
  if (outcome === "kept") return subject === "person" ? "No action taken" : `${name} kept`;
  return `${name} report closed`;
}
