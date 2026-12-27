"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import type { RouterOutputs } from "@yousiverse/api";
import { DRAWINGS, DRAWN_PREFIX, type Drawing } from "@yousiverse/api/drawings";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from "@yousiverse/ui/components/dialog";
import { Input } from "@yousiverse/ui/components/input";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useId, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";
import { DrawnAvatar, drawingHue, drawingLabel } from "./drawn-avatars";

type Me = RouterOutputs["profiles"]["me"];

type Choice =
  | { kind: "current" }
  | { kind: "initials" }
  | { kind: "drawn"; drawing: Drawing }
  | { kind: "poster"; mediaId: string; posterUrl: string; title: string }
  | { kind: "upload"; picture: Blob; previewUrl: string };

type Tab = "drawn" | "poster" | "upload" | "initials";

const UPLOAD_SIDE = 512;
const UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"];

const SAVE_FAILED = "Couldn't save your picture. Try again.";

const SAVE_PROBLEMS: Record<string, string> = {
  BAD_REQUEST: "That picture cannot be used. Choose a JPEG, PNG, or WebP under 2 MB.",
  NOT_FOUND: "That title is no longer in your library. Choose another.",
};

function pictureOf(choice: Choice, me: Me): string | null {
  if (choice.kind === "current") return me.picture;
  if (choice.kind === "drawn") return `${DRAWN_PREFIX}${choice.drawing}`;
  if (choice.kind === "poster") return choice.posterUrl;
  if (choice.kind === "upload") return choice.previewUrl;
  return null;
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

async function squared(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const size = Math.min(UPLOAD_SIDE, side);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot resize pictures.");
  context.drawImage(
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
  const webp = await canvasBlob(canvas, "image/webp", 0.86);
  if (webp?.type === "image/webp") return webp;
  const jpeg = await canvasBlob(canvas, "image/jpeg", 0.88);
  if (!jpeg) throw new Error("The picture could not be prepared.");
  return jpeg;
}

async function base64Of(picture: Blob): Promise<string> {
  const bytes = new Uint8Array(await picture.arrayBuffer());
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function initialChoice(me: Me): Choice {
  if (me.pictureKind === "drawn" && me.pictureDrawing) {
    return { kind: "drawn", drawing: me.pictureDrawing as Drawing };
  }
  return me.picture ? { kind: "current" } : { kind: "initials" };
}

function Drawings({ chosen, onChoose }: { chosen: Choice; onChoose: (choice: Choice) => void }) {
  return (
    <fieldset className="pick-grid">
      <legend className="sr-only">Drawings</legend>
      {DRAWINGS.map((drawing) => (
        <label key={drawing} className="pick">
          <input
            type="radio"
            name="drawing"
            className="sr-only"
            checked={chosen.kind === "drawn" && chosen.drawing === drawing}
            onChange={() => onChoose({ kind: "drawn", drawing })}
          />
          <span className="pick__chosen" aria-hidden="true">
            <Icon name="check" size="sm" />
          </span>
          <span
            className="av av--art"
            style={{ "--sz": "56px", "--h": drawingHue(drawing) } as React.CSSProperties}
          >
            <DrawnAvatar drawing={drawing} />
          </span>
          <span>{drawingLabel(drawing)}</span>
        </label>
      ))}
    </fieldset>
  );
}

function Posters({
  chosen,
  currentMediaId,
  onChoose,
}: {
  chosen: Choice;
  currentMediaId: string | null;
  onChoose: (choice: Choice) => void;
}) {
  const trpc = useTRPC();
  const id = useId();
  const [query, setQuery] = useState("");
  const asked = useDeferredValue(query.trim());
  const posters = useQuery(trpc.profiles.posterChoices.queryOptions({ query: asked || undefined }));
  const chosenId =
    chosen.kind === "poster" ? chosen.mediaId : chosen.kind === "current" ? currentMediaId : null;

  return (
    <>
      <div className="field">
        <label htmlFor={`${id}-find`}>Find a title in your library</label>
        <Input
          id={`${id}-find`}
          type="search"
          value={query}
          maxLength={100}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      {posters.isError ? (
        <p className="error" role="alert" style={{ marginTop: 12 }}>
          Couldn't load your library. Try again.
        </p>
      ) : posters.data?.length === 0 ? (
        <div className="empty">
          <p>{asked ? "No matches in your library" : "No posters in your library yet"}</p>
        </div>
      ) : (
        <fieldset className="pick-grid" style={{ marginTop: 12 }} aria-busy={posters.isPending}>
          <legend className="sr-only">Posters from your library</legend>
          {posters.data?.map((title) => (
            <label key={title.mediaId} className="pick">
              <input
                type="radio"
                name="poster"
                className="sr-only"
                checked={chosenId === title.mediaId}
                onChange={() =>
                  onChoose({
                    kind: "poster",
                    mediaId: title.mediaId,
                    posterUrl: title.posterUrl,
                    title: title.title,
                  })
                }
              />
              <span className="pick__chosen" aria-hidden="true">
                <Icon name="check" size="sm" />
              </span>
              <span className="av av--art" style={{ "--sz": "56px" } as React.CSSProperties}>
                {/* biome-ignore lint/performance/noImgElement: the provider's CDN already serves sized images, so Next's optimizer would only add cost. */}
                <img src={title.posterUrl} alt="" loading="lazy" decoding="async" />
              </span>
              <span>{title.title}</span>
            </label>
          ))}
        </fieldset>
      )}
    </>
  );
}

function Upload({ onChoose }: { onChoose: (choice: Choice) => void }) {
  const id = useId();
  const [problem, setProblem] = useState<string>();

  async function read(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setProblem(undefined);
    if (!UPLOAD_TYPES.includes(file.type)) {
      setProblem("Choose a JPEG, PNG, or WebP picture.");
      return;
    }
    try {
      const picture = await squared(file);
      onChoose({ kind: "upload", picture, previewUrl: URL.createObjectURL(picture) });
    } catch (error) {
      console.error("A picture could not be read", error);
      setProblem("Couldn't read that picture. Try another.");
    }
  }

  return (
    <div className="picker__drop">
      <label className="btn btn--soft" htmlFor={`${id}-file`}>
        <Icon name="upload" />
        Choose a picture
      </label>
      <input
        id={`${id}-file`}
        type="file"
        accept={UPLOAD_TYPES.join(",")}
        className="sr-only"
        onChange={read}
      />
      <p className="hint">
        JPEG, PNG, or WebP, cropped to a square. Visible to everyone and subject to moderation.
      </p>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

function captionOf(choice: Choice): string {
  if (choice.kind === "poster") return `The poster of ${choice.title}`;
  if (choice.kind === "drawn") return drawingLabel(choice.drawing);
  if (choice.kind === "upload") return "The picture you chose";
  return choice.kind === "current" ? "Your picture now" : "Your initials";
}

function usePictureChoice(me: Me) {
  const trpc = useTRPC();
  const [choice, setChoice] = useState<Choice>(() => initialChoice(me));
  const [problem, setProblem] = useState<string>();
  const setPicture = useMutation(trpc.profiles.setPicture.mutationOptions());
  const upload = useMutation(trpc.profiles.uploadPicture.mutationOptions());

  const previewUrl = choice.kind === "upload" ? choice.previewUrl : null;
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const unchanged =
    choice.kind === "current" ||
    (choice.kind === "initials" && me.pictureKind === "initials") ||
    (choice.kind === "drawn" && me.pictureKind === "drawn" && choice.drawing === me.pictureDrawing);

  /** Stores the choice, and answers whether it was stored. */
  async function save(): Promise<boolean> {
    setProblem(undefined);
    try {
      if (choice.kind === "upload") {
        await upload.mutateAsync({ data: await base64Of(choice.picture) });
      } else if (choice.kind === "poster") {
        await setPicture.mutateAsync({ kind: "poster", mediaId: choice.mediaId });
      } else if (choice.kind !== "current") {
        await setPicture.mutateAsync(choice);
      }
      return true;
    } catch (error) {
      const code = (error as { data?: { code?: string } }).data?.code;
      setProblem(code ? (SAVE_PROBLEMS[code] ?? SAVE_FAILED) : SAVE_FAILED);
      return false;
    }
  }

  function startOver() {
    setChoice(initialChoice(me));
    setProblem(undefined);
  }

  const saving = setPicture.isPending || upload.isPending;
  return { choice, setChoice, problem, unchanged, saving, save, startOver };
}

type ChoicesProps = {
  me: Me;
  picked: ReturnType<typeof usePictureChoice>;
  /** Off for someone who has no library to choose a poster from yet. */
  posters?: boolean;
};

function PictureChoices({ me, picked, posters = true }: ChoicesProps) {
  const { choice, setChoice, problem } = picked;
  const [tab, setTab] = useState<Tab>(me.pictureKind === "initials" ? "drawn" : me.pictureKind);
  const tabs: { id: Tab; label: string }[] = [
    { id: "drawn", label: "Drawings" },
    ...(posters ? [{ id: "poster" as const, label: "From your library" }] : []),
    ...(me.canUploadPicture ? [{ id: "upload" as const, label: "Upload" }] : []),
    { id: "initials", label: "Initials" },
  ];

  function chooseTab(next: Tab) {
    setTab(next);
    if (next === "initials") setChoice({ kind: "initials" });
  }

  return (
    <>
      <div className="picker__preview">
        <Avatar username={me.username} name={me.name} picture={pictureOf(choice, me)} size={64} />
        <p className="hint">{captionOf(choice)}</p>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be laid out as one segmented row. */}
      <div className="seg seg--sm" role="group" aria-label="Kind of picture">
        {tabs.map((each) => (
          <button
            key={each.id}
            type="button"
            aria-pressed={tab === each.id}
            onClick={() => chooseTab(each.id)}
          >
            {each.label}
          </button>
        ))}
      </div>
      <div className="picker__panel">
        {tab === "drawn" && <Drawings chosen={choice} onChoose={setChoice} />}
        {tab === "poster" && (
          <Posters
            chosen={choice}
            currentMediaId={me.pictureKind === "poster" ? me.pictureMediaId : null}
            onChoose={setChoice}
          />
        )}
        {tab === "upload" && <Upload onChoose={setChoice} />}
        {tab === "initials" && (
          <p className="hint">Uses your initials on a color generated from your username</p>
        )}
      </div>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}

export function WelcomePicture({ me, onDone }: { me: Me; onDone: () => void }) {
  const picked = usePictureChoice(me);

  async function next() {
    if (picked.unchanged || (await picked.save())) onDone();
  }

  return (
    <>
      <h1 className="d2">Choose your picture</h1>
      <PictureChoices me={me} picked={picked} posters={false} />
      <div>
        <button type="button" className="btn btn--primary" disabled={picked.saving} onClick={next}>
          Continue
        </button>
      </div>
    </>
  );
}

export function PicturePicker({ me }: { me: Me }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const picked = usePictureChoice(me);

  function openPicker(next: boolean) {
    setOpen(next);
    if (next) picked.startOver();
  }

  async function save() {
    if (!(await picked.save())) return;
    setOpen(false);
    toast("Picture saved");
    router.refresh();
  }

  return (
    <div className="picnow">
      <Avatar username={me.username} name={me.name} picture={me.picture} size={64} />
      <div className="picnow__text">
        <button type="button" className="btn btn--soft btn--sm" onClick={() => openPicker(true)}>
          <Icon name="pencil" />
          Change picture
        </button>
      </div>

      <Dialog open={open} onOpenChange={openPicker}>
        <DialogContent className="dialog--wide">
          <DialogTitle>Your picture</DialogTitle>
          <PictureChoices me={me} picked={picked} />
          <DialogFooter>
            <DialogClose asChild>
              <button type="button" className="btn btn--ghost">
                Cancel
              </button>
            </DialogClose>
            <button
              type="button"
              className="btn btn--primary"
              disabled={picked.saving || picked.unchanged}
              onClick={save}
            >
              Save
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
