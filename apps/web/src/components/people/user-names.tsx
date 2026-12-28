import { Fragment } from "react";
import { MemberName } from "@/components/member-name";

const list = new Intl.ListFormat("en-US", { type: "conjunction" });

type Props = {
  usernames: string[];
  /** The viewer, who is written as "you". */
  me: string;
  /** Whether the names open the sentence, so "You". */
  opening?: boolean;
  /** Not inside a link or a button, which cannot hold a link. */
  linked?: boolean;
};

/** Usernames in a sentence, each drawn as a user: "you, ada, and grace". */
export function UserNames({ usernames, me, opening = false, linked = true }: Props) {
  return list.formatToParts(usernames).map(({ type, value }, index) => {
    if (type === "element" && value !== me && linked) {
      return <MemberName key={value} username={value} />;
    }
    if (type === "element" && value !== me) {
      return (
        <b key={value} className="who">
          {value}
        </b>
      );
    }
    const words = type !== "element" ? value : opening && index === 0 ? "You" : "you";
    // biome-ignore lint/suspicious/noArrayIndexKey: the parts are in reading order, never reordered.
    return <Fragment key={index}>{words}</Fragment>;
  });
}
