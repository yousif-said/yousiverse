import { isMediaType, MEDIA_TYPES, type MediaType } from "./media";

export function typesFrom(value: string | string[] | undefined): MediaType[] {
  const named = new Set((typeof value === "string" ? value : "").split(",").filter(isMediaType));
  return MEDIA_TYPES.filter((type) => named.has(type));
}

export function toggledType(chosen: MediaType[], type: MediaType): MediaType[] {
  const next = chosen.includes(type) ? chosen.filter((other) => other !== type) : [...chosen, type];
  return MEDIA_TYPES.filter((other) => next.includes(other));
}

export function withTypes(address: string, types: MediaType[]): string {
  const [path, query = ""] = address.split("?");
  const search = new URLSearchParams(query);
  search.delete("types");
  if (types.length > 0) search.set("types", types.join(","));
  const shown = search.toString().replaceAll("%2C", ",");
  return shown ? `${path}?${shown}` : (path ?? address);
}
