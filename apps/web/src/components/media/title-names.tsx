import { Fragment } from "react";

const list = new Intl.ListFormat("en-US", { type: "conjunction" });

/** Titles named in running text, each set apart from the words around it: "*Dune* and *Hades*". */
export function TitleNames({ names }: { names: string[] }) {
  return list.formatToParts(names).map(({ type, value }, index) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: the parts are in reading order, never reordered.
    <Fragment key={index}>{type === "element" ? <cite>{value}</cite> : value}</Fragment>
  ));
}
