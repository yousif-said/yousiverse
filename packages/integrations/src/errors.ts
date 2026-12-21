export type ProviderName =
  | "tmdb"
  | "igdb"
  | "open_library"
  | "watchmode"
  | "itad"
  | "steam"
  | "trakt"
  | "wikidata"
  | "resend";

export type ProviderErrorKind = "not_found" | "rate_limited" | "unavailable" | "invalid_response";

export class ProviderError extends Error {
  constructor(
    readonly provider: ProviderName,
    readonly kind: ProviderErrorKind,
    detail: string,
    options?: ErrorOptions,
  ) {
    super(`${provider}: ${detail}`, options);
    this.name = "ProviderError";
  }
}
