import { Fragment } from "react";

const list = new Intl.ListFormat("en-US", { type: "conjunction" });

export function TitleNames({ names }: { names: string[] }) {
  return list.formatToParts(names).map(({ type, value }, index) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: the parts are in reading order, never reordered.
    <Fragment key={index}>{type === "element" ? <cite>{value}</cite> : value}</Fragment>
  ));
}
