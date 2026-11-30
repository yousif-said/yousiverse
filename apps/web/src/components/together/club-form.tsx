"use client";

import { DialogClose, DialogFooter, DialogTitle } from "@yousiverse/ui/components/dialog";
import { Input } from "@yousiverse/ui/components/input";
import { Textarea } from "@yousiverse/ui/components/textarea";
import { useId, useState } from "react";
import { Icon } from "@/components/ui/icon";
import {
  ACCESS,
  BANNERS,
  CLUB_ACCESS_LEVELS,
  CLUB_BANNERS,
  type Club,
  type ClubAccess,
  type ClubBanner,
  FIRST_BANNER,
} from "@/lib/clubs";
import type { MediaType } from "@/lib/media";
import { MediaPicks } from "./media-picks";
import { problemFrom } from "./problem";
import { Segmented } from "./segmented";

export type ClubDetails = {
  name: string;
  description: string;
  access: ClubAccess;
  mediaTypes: MediaType[];
  banner: ClubBanner;
};

type Props = {
  heading: string;
  /** The club being edited. Left out to start a new one. */
  club?: Pick<Club, "name" | "description" | "access" | "mediaTypes" | "banner">;
  submitLabel: string;
  /** Stores the details. If it throws, the form says the club could not be saved. */
  save: (details: ClubDetails) => Promise<void>;
  /** More settings, between the fields and the buttons. */
  children?: React.ReactNode;
};

const ACCESS_CHOICES = CLUB_ACCESS_LEVELS.map((level) => ({
  value: level,
  label: ACCESS[level].choice,
  icon: ACCESS[level].icon,
}));

/**
 * The inside of a dialog that starts a club or changes one: name, what it covers, who can join,
 * and its banner. A new club starts with nothing chosen but the first banner.
 */
export function ClubForm({ heading, club, submitLabel, save, children }: Props) {
  const id = useId();
  const [mediaTypes, setMediaTypes] = useState<MediaType[]>(club?.mediaTypes ?? []);
  const [access, setAccess] = useState<ClubAccess | undefined>(club?.access);
  const [banner, setBanner] = useState<ClubBanner>(club?.banner ?? FIRST_BANNER);
  const [problem, setProblem] = useState<string>();
  const [isSaving, setIsSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mediaTypes.length === 0) {
      setProblem("Choose at least one kind of title for the club to cover.");
      return;
    }
    if (!access) {
      setProblem("Choose who can join the club.");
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
        banner,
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
        <span id={`${id}-covers`}>What it covers</span>
        <MediaPicks labelledBy={`${id}-covers`} value={mediaTypes} onChange={setMediaTypes} />
        <span className="hint">Members can only pick these kinds of titles.</span>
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
      <div className="field">
        <span id={`${id}-banner`}>Banner</span>
        <fieldset className="banners min-w-0" aria-labelledby={`${id}-banner`}>
          {CLUB_BANNERS.map((name) => (
            <button
              key={name}
              type="button"
              className={`banner banner--${name}`}
              aria-pressed={name === banner}
              title={BANNERS[name]}
              onClick={() => setBanner(name)}
            >
              <span className="sr-only">{BANNERS[name]}</span>
              {name === banner && (
                // The pictures are dark in day mode too, so the tick on one is always light.
                <span className="night">
                  <Icon name="check" />
                </span>
              )}
            </button>
          ))}
        </fieldset>
        <span className="hint">The picture across the top of the club’s page.</span>
      </div>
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
