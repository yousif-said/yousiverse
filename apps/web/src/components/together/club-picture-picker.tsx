"use client";

import { useMutation } from "@tanstack/react-query";
import { DRAWINGS, DRAWN_PREFIX, type Drawing } from "@yousiverse/api/drawings";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { DrawnAvatar, drawingLabel } from "@/components/people/drawn-avatars";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

const UPLOAD_SIDE = 512;
const UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"];

async function prepareImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const size = Math.min(UPLOAD_SIDE, side);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Cannot resize picture");
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    size,
    size,
  );
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.86),
  );
  if (!blob) throw new Error("Cannot prepare picture");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

type Props = {
  clubId: string;
  currentPicture: string | null;
  canUpload: boolean;
};

export function ClubPicturePicker({ clubId, currentPicture, canUpload }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const uploadId = useId();
  const [selected, setSelected] = useState<string | null>(currentPicture);
  const [problem, setProblem] = useState<string>();
  const setPicture = useMutation(trpc.clubs.setPicture.mutationOptions());
  const uploadPicture = useMutation(trpc.clubs.uploadPicture.mutationOptions());
  const busy = setPicture.isPending || uploadPicture.isPending;

  async function chooseDrawing(drawing: Drawing) {
    setProblem(undefined);
    try {
      await setPicture.mutateAsync({ id: clubId, choice: { kind: "drawn", drawing } });
      setSelected(`${DRAWN_PREFIX}${drawing}`);
      toast("Club picture updated");
      router.refresh();
    } catch {
      setProblem("Could not update club picture");
    }
  }

  async function resetBanner() {
    setProblem(undefined);
    try {
      await setPicture.mutateAsync({ id: clubId, choice: { kind: "none" } });
      setSelected(null);
      toast("Reset to default banner");
      router.refresh();
    } catch {
      setProblem("Could not reset club picture");
    }
  }

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!UPLOAD_TYPES.includes(file.type)) {
      setProblem("Choose a JPEG, PNG, or WebP picture");
      return;
    }
    setProblem(undefined);
    try {
      const data = await prepareImage(file);
      await uploadPicture.mutateAsync({ id: clubId, data });
      toast("Club picture uploaded");
      router.refresh();
    } catch {
      setProblem("Could not upload picture");
    }
  }

  return (
    <div className="field">
      <div className="flex items-center justify-between gap-2">
        <span>Club picture</span>
        {selected && (
          <button type="button" className="link text-xs" disabled={busy} onClick={resetBanner}>
            Reset to default banner
          </button>
        )}
      </div>
      <fieldset className="club-picture-grid" aria-label="Preset club pictures">
        {DRAWINGS.slice(0, 12).map((drawing) => {
          const active = selected === `${DRAWN_PREFIX}${drawing}`;
          return (
            <button
              key={drawing}
              type="button"
              className={active ? "club-pic-opt is-active" : "club-pic-opt"}
              title={drawingLabel(drawing)}
              aria-label={drawingLabel(drawing)}
              aria-pressed={active}
              disabled={busy}
              onClick={() => chooseDrawing(drawing)}
            >
              <span className="inline-block size-10.5 overflow-hidden rounded-full">
                <DrawnAvatar drawing={drawing} />
              </span>
            </button>
          );
        })}
      </fieldset>
      {canUpload && (
        <div>
          <input
            id={uploadId}
            type="file"
            accept={UPLOAD_TYPES.join(",")}
            className="sr-only"
            disabled={busy}
            onChange={onFile}
          />
          <label htmlFor={uploadId} className="btn btn--soft btn--sm cursor-pointer">
            <Icon name="upload" size="sm" />
            Upload image
          </label>
        </div>
      )}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
