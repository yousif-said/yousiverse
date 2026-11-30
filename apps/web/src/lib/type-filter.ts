import { isMediaType, MEDIA_TYPES, type MediaType } from "./media";

/** The media types named in an address (`?types=movie,book`), in the usual order. None means all. */
export function typesFrom(value: string | string[] | undefined): MediaType[] {
  const named = new Set((typeof value === "string" ? value : "").split(",").filter(isMediaType));
  return MEDIA_TYPES.filter((type) => named.has(type));
}

/** The types chosen after one is added or taken out. */
export function toggledType(chosen: MediaType[], type: MediaType): MediaType[] {
  const next = chosen.includes(type) ? chosen.filter((other) => other !== type) : [...chosen, type];
  return MEDIA_TYPES.filter((other) => next.includes(other));
}

/** The address with `types` set to these, or taken out when there are none. */
export function withTypes(address: string, types: MediaType[]): string {
  const [path, query = ""] = address.split("?");
  const search = new URLSearchParams(query);
  search.delete("types");
  if (types.length > 0) search.set("types", types.join(","));
  const shown = search.toString().replaceAll("%2C", ",");
  return shown ? `${path}?${shown}` : (path ?? address);
}
