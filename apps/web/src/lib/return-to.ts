export type Asked = Record<string, string | string[] | undefined>;

/** Where signing in leads back to: the page with the parts of its address that choose what it shows. */
export function returnTo(path: string, asked: Asked, keep: readonly string[]): string {
  const params = new URLSearchParams();
  for (const key of keep) {
    const value = asked[key];
    if (typeof value === "string" && value) params.set(key, value);
  }
  return params.size > 0 ? `${path}?${params}` : path;
}
