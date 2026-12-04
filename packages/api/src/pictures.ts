import { TRPCError } from "@trpc/server";
import { del, put } from "@vercel/blob";
import type { Database } from "@yousiverse/db";
import { profiles } from "@yousiverse/db/schema";
import { eq } from "drizzle-orm";
import type { Drawing } from "./drawings";
import { pictureStoreToken } from "./env";

/** The largest picture accepted. The app shrinks a picture to 512 pixels square before sending it. */
export const MAX_PICTURE_BYTES = 2 * 1024 * 1024;

/** Whether people can upload a picture here: only where Vercel Blob is set up. */
export const canUploadPictures = pictureStoreToken !== null;

const EXTENSIONS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
type PictureType = keyof typeof EXTENSIONS;

const startsWith = (bytes: Uint8Array, expected: number[], offset = 0) =>
  expected.every((byte, index) => bytes[offset + index] === byte);
const ascii = (text: string) => [...text].map((letter) => letter.charCodeAt(0));

/**
 * What kind of image the bytes are, read from the bytes themselves rather than from what the
 * browser said: JPEG, PNG, or WebP. Null for anything else.
 */
export function pictureTypeOf(bytes: Uint8Array): PictureType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, ...ascii("PNG\r\n"), 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, ascii("RIFF")) && startsWith(bytes, ascii("WEBP"), 8)) return "image/webp";
  return null;
}

/**
 * Keeps an uploaded picture in Vercel Blob and gives its address. The name is random: it says
 * nothing about whose picture it is.
 */
async function keepUpload(bytes: Uint8Array, type: PictureType): Promise<string> {
  if (!pictureStoreToken) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Uploading is not set up here." });
  }
  try {
    const { url } = await put(
      `pictures/${crypto.randomUUID()}.${EXTENSIONS[type]}`,
      Buffer.from(bytes),
      { access: "public", contentType: type, addRandomSuffix: false, token: pictureStoreToken },
    );
    return url;
  } catch (error) {
    console.error("A picture could not be stored in Vercel Blob", error);
    throw new TRPCError({
      code: "SERVICE_UNAVAILABLE",
      message: "Your picture could not be stored right now. Try again in a little while.",
    });
  }
}

/**
 * Deletes an uploaded picture from Vercel Blob once nothing shows it. If that fails, the cause
 * is logged and the person carries on: the picture is no longer shown anywhere either way.
 */
export async function forgetUpload(url: string | null | undefined): Promise<void> {
  if (!url || !pictureStoreToken) return;
  try {
    await del(url, { token: pictureStoreToken });
  } catch (error) {
    console.error("An uploaded picture could not be deleted from Vercel Blob", error);
  }
}

/** A person's picture, as it is stored on their profile. */
export type PictureChoice =
  | { kind: "initials" }
  | { kind: "drawn"; drawing: Drawing }
  | { kind: "poster"; mediaId: string }
  | { kind: "upload"; url: string };

/**
 * Makes `choice` the person's picture, and deletes the upload it replaces, if any. Answers
 * PRECONDITION_FAILED for someone without a profile yet.
 */
export async function setPicture(db: Database, userId: string, choice: PictureChoice) {
  const columns = {
    pictureKind: choice.kind,
    pictureDrawing: choice.kind === "drawn" ? choice.drawing : null,
    pictureUrl: choice.kind === "upload" ? choice.url : null,
    pictureMediaId: choice.kind === "poster" ? choice.mediaId : null,
  };
  const replaced = await db.transaction(async (tx) => {
    const [before] = await tx
      .select({ url: profiles.pictureUrl })
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .for("update");
    if (!before) return null;
    await tx.update(profiles).set(columns).where(eq(profiles.userId, userId));
    return before;
  });
  // Nobody reaches Settings before the welcome step makes their profile.
  if (!replaced) throw new TRPCError({ code: "PRECONDITION_FAILED" });
  if (replaced.url !== columns.pictureUrl) await forgetUpload(replaced.url);
}

/** Stores an uploaded picture and makes it the person's picture. */
export async function uploadPicture(db: Database, userId: string, bytes: Uint8Array) {
  const type = pictureTypeOf(bytes);
  if (!type) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Choose a JPEG, PNG, or WebP picture." });
  }
  if (bytes.byteLength > MAX_PICTURE_BYTES) {
    throw new TRPCError({ code: "PAYLOAD_TOO_LARGE", message: "That picture is too large." });
  }
  const url = await keepUpload(bytes, type);
  try {
    await setPicture(db, userId, { kind: "upload", url });
  } catch (error) {
    await forgetUpload(url);
    throw error;
  }
}
