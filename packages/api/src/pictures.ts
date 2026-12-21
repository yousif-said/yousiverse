import { TRPCError } from "@trpc/server";
import { del, put } from "@vercel/blob";
import type { Database } from "@yousiverse/db";
import { clubs, profiles } from "@yousiverse/db/schema";
import { eq } from "drizzle-orm";
import type { ClubDrawing, Drawing } from "./drawings";
import { pictureStoreToken } from "./env";

export const MAX_PICTURE_BYTES = 2 * 1024 * 1024;

export const canUploadPictures = pictureStoreToken !== null;

const EXTENSIONS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
type PictureType = keyof typeof EXTENSIONS;

const startsWith = (bytes: Uint8Array, expected: number[], offset = 0) =>
  expected.every((byte, index) => bytes[offset + index] === byte);
const ascii = (text: string) => [...text].map((letter) => letter.charCodeAt(0));

export function pictureTypeOf(bytes: Uint8Array): PictureType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, ...ascii("PNG\r\n"), 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, ascii("RIFF")) && startsWith(bytes, ascii("WEBP"), 8)) return "image/webp";
  return null;
}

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

export async function forgetUpload(url: string | null | undefined): Promise<void> {
  if (!url || !pictureStoreToken) return;
  try {
    await del(url, { token: pictureStoreToken });
  } catch (error) {
    console.error("An uploaded picture could not be deleted from Vercel Blob", error);
  }
}

export type PictureChoice =
  | { kind: "initials" }
  | { kind: "drawn"; drawing: Drawing }
  | { kind: "poster"; mediaId: string }
  | { kind: "upload"; url: string };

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
  if (!replaced) throw new TRPCError({ code: "PRECONDITION_FAILED" });
  if (replaced.url !== columns.pictureUrl) await forgetUpload(replaced.url);
}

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

export type ClubPictureChoice =
  | { kind: "none" }
  | { kind: "drawn"; drawing: ClubDrawing }
  | { kind: "upload"; url: string };

export async function setClubPicture(db: Database, clubId: string, choice: ClubPictureChoice) {
  const columns = {
    pictureKind: choice.kind === "none" ? null : choice.kind,
    pictureDrawing: choice.kind === "drawn" ? choice.drawing : null,
    pictureUrl: choice.kind === "upload" ? choice.url : null,
  };
  const replaced = await db.transaction(async (tx) => {
    const [before] = await tx
      .select({ url: clubs.pictureUrl })
      .from(clubs)
      .where(eq(clubs.id, clubId))
      .for("update");
    if (!before) return null;
    await tx.update(clubs).set(columns).where(eq(clubs.id, clubId));
    return before;
  });
  if (!replaced) throw new TRPCError({ code: "NOT_FOUND" });
  if (replaced.url !== columns.pictureUrl) await forgetUpload(replaced.url);
}

export async function uploadClubPicture(db: Database, clubId: string, bytes: Uint8Array) {
  const type = pictureTypeOf(bytes);
  if (!type) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Choose a JPEG, PNG, or WebP picture." });
  }
  if (bytes.byteLength > MAX_PICTURE_BYTES) {
    throw new TRPCError({ code: "PAYLOAD_TOO_LARGE", message: "That picture is too large." });
  }
  const url = await keepUpload(bytes, type);
  try {
    await setClubPicture(db, clubId, { kind: "upload", url });
  } catch (error) {
    await forgetUpload(url);
    throw error;
  }
}
