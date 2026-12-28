"use client";

import type { ClubScene } from "@yousiverse/api/drawings";
import { DialogClose, DialogFooter } from "@yousiverse/ui/components/dialog";
import { Input } from "@yousiverse/ui/components/input";
import { Textarea } from "@yousiverse/ui/components/textarea";
import { useId, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/segmented";
import { ACCESS, CLUB_ACCESS_LEVELS, type Club, type ClubAccess } from "@/lib/clubs";
import type { MediaType } from "@/lib/media";
import { ClubSceneGrid } from "./club-scene-grid";
import { MediaPicks } from "./media-picks";
import { problemFrom } from "./problem";

export type ClubDetails = {
  name: string;
  description: string;
  access: ClubAccess;
  mediaTypes: MediaType[];
  pictureDrawing?: ClubScene;
};

type Props = {
  club?: Pick<Club, "name" | "description" | "access" | "mediaTypes">;
  submitLabel: string;
  save: (details: ClubDetails) => Promise<void>;
  /** Named so a button outside the form can send it. */
  formId?: string;
  /** Kept as typed, but out of sight while another part of the club is shown. */
  hidden?: boolean;
  /** Something here needs putting right before it can be saved. */
  onProblem?: () => void;
  onDelete?: () => void;
};

const ACCESS_CHOICES = CLUB_ACCESS_LEVELS.map((level) => ({
  value: level,
  label: ACCESS[level].label,
  icon: ACCESS[level].icon,
}));

export function ClubForm({
  club,
  submitLabel,
  save,
  formId,
  hidden = false,
  onProblem,
  onDelete,
}: Props) {
  const id = useId();
  const [mediaTypes, setMediaTypes] = useState<MediaType[]>(club?.mediaTypes ?? []);
  const [access, setAccess] = useState<ClubAccess | undefined>(club?.access);
  const [pictureDrawing, setPictureDrawing] = useState<ClubScene | undefined>();
  const [problem, setProblem] = useState<string>();
  const [choosingBanner, setChoosingBanner] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  function refuse(message: string) {
    setProblem(message);
    onProblem?.();
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mediaTypes.length === 0) {
      refuse("Choose at least one media type");
      return;
    }
    if (!access) {
      refuse("Choose who can see it");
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
      refuse(problemFrom(error, "Couldn't save the club. Try again."));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form
      id={formId}
      onSubmit={submit}
      onInvalidCapture={onProblem}
      className={hidden ? "hidden" : "contents"}
    >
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
        <label htmlFor={`${id}-description`}>
          What is it about? <span className="hint">(optional)</span>
        </label>
        <Textarea
          id={`${id}-description`}
          name="description"
          className="textarea--short"
          maxLength={500}
          defaultValue={club?.description ?? ""}
        />
      </div>
      <div className="field">
        <span id={`${id}-covers`}>What it covers</span>
        <MediaPicks labelledBy={`${id}-covers`} value={mediaTypes} onChange={setMediaTypes} />
      </div>
      <div className="field">
        <span id={`${id}-access`}>Who can see it</span>
        <Segmented
          labelledBy={`${id}-access`}
          options={ACCESS_CHOICES}
          value={access}
          onChange={setAccess}
        />
        {access && <span className="hint">{ACCESS[access].hint}</span>}
      </div>
      {!club &&
        (choosingBanner ? (
          <div className="field">
            <span>
              Banner <span className="hint">(optional)</span>
            </span>
            <ClubSceneGrid
              chosen={pictureDrawing}
              onChoose={(scene) =>
                setPictureDrawing((current) => (current === scene ? undefined : scene))
              }
            />
          </div>
        ) : (
          <button
            type="button"
            className="btn btn--soft btn--sm self-start"
            onClick={() => setChoosingBanner(true)}
          >
            <Icon name="plus" size="sm" />
            Add a banner
          </button>
        ))}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      <DialogFooter>
        {onDelete && (
          <button
            type="button"
            className="btn btn--soft btn--danger mr-auto"
            aria-label="Delete club"
            onClick={onDelete}
          >
            Delete
          </button>
        )}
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
