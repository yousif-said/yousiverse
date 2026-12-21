const ASKS_A_PROVIDER = [
  "/",
  "/movies",
  "/tv",
  "/games",
  "/books",
  "/creators",
  "/search",
  "/discover",
  "/recommendations",
  "/for-us",
];
const NOT_A_PAGE = ["/api", "/sign-in", "/settings/export"];

const isUnder = (pathname: string, place: string) =>
  pathname === place || pathname.startsWith(`${place}/`);

// Rendering these pages can store a title or spend a provider's allowance, which pointing at a link must not do.
export function mayPreload(pathname: string): boolean {
  return ![...ASKS_A_PROVIDER, ...NOT_A_PAGE].some((place) => isUnder(pathname, place));
}
