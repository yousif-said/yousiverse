import sharp from "sharp";
import { ProviderError, type ProviderName } from "../errors";
import { imageAt } from "../images";
import { dominantColor, SAMPLE } from "./color";

export { dominantColor } from "./color";

export type ArtworkMeasure = {
  /** The dominant color's hue, 0 to 359 degrees. */
  hue: number;
  /** How vivid that color is, 0 to 100. A black-and-white image measures 0. */
  saturation: number;
  /** Width over height, times 1000. */
  aspect: number;
};

const TIMEOUT_MS = 2500;

/**
 * Reads a title's poster from its provider and measures its dominant color and its shape.
 * Null when provider calls are answered from recorded responses, which hold no images.
 */
export async function measureArtwork(
  provider: ProviderName,
  url: string,
): Promise<ArtworkMeasure | null> {
  if (process.env.PROVIDER_FIXTURES === "true") return null;
  const { pathname } = new URL(url);

  let response: Response;
  try {
    response = await fetch(imageAt(url, "small"), { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (cause) {
    throw new ProviderError(provider, "unavailable", `request to ${pathname} failed`, { cause });
  }
  if (!response.ok) {
    const kind = response.status === 404 ? "not_found" : "unavailable";
    throw new ProviderError(provider, kind, `${pathname} responded ${response.status}`);
  }

  try {
    const image = sharp(Buffer.from(await response.arrayBuffer()));
    const { width, height } = await image.metadata();
    const pixels = await image
      .resize(SAMPLE, SAMPLE, { fit: "fill" })
      .removeAlpha()
      .toColourspace("srgb")
      .raw()
      .toBuffer();
    return { ...dominantColor(pixels), aspect: Math.round((width / height) * 1000) };
  } catch (cause) {
    throw new ProviderError(provider, "invalid_response", `${pathname} is not a readable image`, {
      cause,
    });
  }
}

/** The widest a kept cover is. A book's page draws its cover about this wide on a sharp screen. */
const COVER_WIDTH = 500;
const COVER_TIMEOUT_MS = 8000;

/**
 * Reads a book's cover from Open Library and shrinks it to a JPEG the app can keep as its own
 * copy. Null when provider calls are answered from recorded responses, which hold no images.
 */
export async function fetchCover(url: string): Promise<Buffer | null> {
  if (process.env.PROVIDER_FIXTURES === "true") return null;
  const { pathname } = new URL(url);

  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(COVER_TIMEOUT_MS) });
  } catch (cause) {
    throw new ProviderError("open_library", "unavailable", `request to ${pathname} failed`, {
      cause,
    });
  }
  if (!response.ok) {
    const kind = response.status === 404 ? "not_found" : "unavailable";
    throw new ProviderError("open_library", kind, `${pathname} responded ${response.status}`);
  }
  try {
    return await sharp(Buffer.from(await response.arrayBuffer()))
      .resize({ width: COVER_WIDTH, withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer();
  } catch (cause) {
    throw new ProviderError("open_library", "invalid_response", `${pathname} is not an image`, {
      cause,
    });
  }
}
