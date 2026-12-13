import sharp from "sharp";
import { ProviderError, type ProviderName } from "../errors";
import { imageAt } from "../images";
import { dominantColor, SAMPLE } from "./color";

export { dominantColor } from "./color";

export type ArtworkMeasure = {
  hue: number;

  saturation: number;

  aspect: number;
};

const TIMEOUT_MS = 2500;
const COVER_WIDTH = 500;
const COVER_TIMEOUT_MS = 8000;

async function fetchImageBytes(
  provider: ProviderName,
  url: string,
  timeoutMs: number,
): Promise<{ bytes: Buffer; pathname: string } | null> {
  if (process.env.PROVIDER_FIXTURES === "true") return null;
  const { pathname } = new URL(url);
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  } catch (cause) {
    throw new ProviderError(provider, "unavailable", `request to ${pathname} failed`, { cause });
  }
  if (!response.ok) {
    const kind = response.status === 404 ? "not_found" : "unavailable";
    throw new ProviderError(provider, kind, `${pathname} responded ${response.status}`);
  }
  return { bytes: Buffer.from(await response.arrayBuffer()), pathname };
}

export async function measureArtwork(
  provider: ProviderName,
  url: string,
): Promise<ArtworkMeasure | null> {
  const fetched = await fetchImageBytes(provider, imageAt(url, "small"), TIMEOUT_MS);
  if (!fetched) return null;
  try {
    const image = sharp(fetched.bytes);
    const { width, height } = await image.metadata();
    const pixels = await image
      .resize(SAMPLE, SAMPLE, { fit: "fill" })
      .removeAlpha()
      .toColourspace("srgb")
      .raw()
      .toBuffer();
    return { ...dominantColor(pixels), aspect: Math.round((width / height) * 1000) };
  } catch (cause) {
    throw new ProviderError(
      provider,
      "invalid_response",
      `${fetched.pathname} is not a readable image`,
      { cause },
    );
  }
}

export async function fetchCover(url: string): Promise<Buffer | null> {
  const fetched = await fetchImageBytes("open_library", url, COVER_TIMEOUT_MS);
  if (!fetched) return null;
  try {
    return await sharp(fetched.bytes)
      .resize({ width: COVER_WIDTH, withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer();
  } catch (cause) {
    throw new ProviderError(
      "open_library",
      "invalid_response",
      `${fetched.pathname} is not an image`,
      { cause },
    );
  }
}
