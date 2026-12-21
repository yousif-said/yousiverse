"use client";

import { CLUB_SCENES, type ClubDrawing, DRAWINGS } from "@yousiverse/api/drawings";
import { DialogClose, DialogFooter, DialogTitle } from "@yousiverse/ui/components/dialog";
import { Input } from "@yousiverse/ui/components/input";
import { Textarea } from "@yousiverse/ui/components/textarea";
import { useId, useState } from "react";
import { DrawnAvatar, drawingLabel } from "@/components/people/drawn-avatars";
import { Segmented } from "@/components/ui/segmented";
import { ACCESS, CLUB_ACCESS_LEVELS, type Club, type ClubAccess } from "@/lib/clubs";
import type { MediaType } from "@/lib/media";
import { CLUB_SCENE_LABELS, ClubSceneArt } from "./club-scenes";
import { MediaPicks } from "./media-picks";
import { problemFrom } from "./problem";

export type ClubDetails = {
  name: string;
  description: string;
  access: ClubAccess;
  mediaTypes: MediaType[];
  pictureDrawing?: ClubDrawing;
};

type Props = {
  heading: string;
  club?: Pick<Club, "name" | "description" | "access" | "mediaTypes">;
  submitLabel: string;
  save: (details: ClubDetails) => Promise<void>;
  children?: React.ReactNode;
};

const ACCESS_CHOICES = CLUB_ACCESS_LEVELS.map((level) => ({
  value: level,
  label: ACCESS[level].choice,
  icon: ACCESS[level].icon,
}));

export function ClubForm({ heading, club, submitLabel, save, children }: Props) {
  const id = useId();
  const [mediaTypes, setMediaTypes] = useState<MediaType[]>(club?.mediaTypes ?? []);
  const [access, setAccess] = useState<ClubAccess | undefined>(club?.access);
  const [pictureDrawing, setPictureDrawing] = useState<ClubDrawing | undefined>();
  const [problem, setProblem] = useState<string>();
  const [isSaving, setIsSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mediaTypes.length === 0) {
      setProblem("Choose at least one media type");
      return;
    }
    if (!access) {
      setProblem("Choose who can join");
      return;
    }
    const form = new FormData(event.currentTarget);
    setProblem(undefined);
    setIsSaving(true);
    try {
      await save({
        name: String(form.get("name")),
        description: String(form.get("description")),
        access,
        mediaTypes,
        pictureDrawing: club ? undefined : pictureDrawing,
      });
    } catch (error) {
      setProblem(problemFrom(error, "The club could not be saved. Check the name and try again."));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="contents">
      <DialogTitle>{heading}</DialogTitle>
      <div className="field">
        <label htmlFor={`${id}-name`}>Name</label>
        <Input
          id={`${id}-name`}
          name="name"
          required
          maxLength={80}
          autoComplete="off"
          defaultValue={club?.name}
          placeholder="Thursday Night Noir"
        />
      </div>
      <div className="field">
        <label htmlFor={`${id}-description`}>What is it about?</label>
        <Textarea
          id={`${id}-description`}
          name="description"
          maxLength={500}
          defaultValue={club?.description ?? ""}
          style={{ minHeight: 80 }}
        />
      </div>
      <div className="field">
        <span id={`${id}-covers`}>Media types</span>
        <MediaPicks labelledBy={`${id}-covers`} value={mediaTypes} onChange={setMediaTypes} />
      </div>
      <div className="field">
        <span id={`${id}-access`}>Who can join</span>
        <Segmented
          labelledBy={`${id}-access`}
          options={ACCESS_CHOICES}
          value={access}
          onChange={setAccess}
        />
      </div>
      {!club && (
        <div className="field">
          <span>
            Club banner <span className="hint">(optional)</span>
          </span>
          <fieldset className="club-scene-grid" aria-label="Club banner scenes">
            {CLUB_SCENES.map((scene) => (
              <button
                key={scene}
                type="button"
                className={pictureDrawing === scene ? "club-scene-opt is-active" : "club-scene-opt"}
                title={CLUB_SCENE_LABELS[scene]}
                aria-label={CLUB_SCENE_LABELS[scene]}
                aria-pressed={pictureDrawing === scene}
                onClick={() => setPictureDrawing((prev) => (prev === scene ? undefined : scene))}
              >
                <ClubSceneArt scene={scene} />
                <span className="club-scene-opt__label">{CLUB_SCENE_LABELS[scene]}</span>
              </button>
            ))}
          </fieldset>
          <fieldset className="club-picture-grid" aria-label="Preset club pictures">
            {DRAWINGS.slice(0, 8).map((drawing) => (
              <button
                key={drawing}
                type="button"
                className={pictureDrawing === drawing ? "club-pic-opt is-active" : "club-pic-opt"}
                title={drawingLabel(drawing)}
                aria-label={drawingLabel(drawing)}
                aria-pressed={pictureDrawing === drawing}
                onClick={() =>
                  setPictureDrawing((prev) => (prev === drawing ? undefined : drawing))
                }
              >
                <span className="inline-block size-9.5 overflow-hidden rounded-full">
                  <DrawnAvatar drawing={drawing} />
                </span>
              </button>
            ))}
          </fieldset>
        </div>
      )}
      {children}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <button type="button" className="btn btn--ghost">
            Cancel
          </button>
        </DialogClose>
        <button type="submit" className="btn btn--primary" disabled={isSaving}>
          {submitLabel}
        </button>
      </DialogFooter>
    </form>
  );
}
