import { Input } from "@yousiverse/ui/components/input";
import { Textarea } from "@yousiverse/ui/components/textarea";
import { useId, useState } from "react";
import { useUsualVisibility } from "@/components/ui/first-save";
import { Segmented } from "@/components/ui/segmented";
import type { MediaType } from "@/lib/media";
import { VISIBILITY_CHOICES, type Visibility } from "@/lib/visibility";
import { MediaPicks } from "./media-picks";

export type ListDetails = {
  name: string;
  description: string;
  visibility: Visibility;
  mediaTypes: MediaType[];
};

type Start = Omit<ListDetails, "description"> & { description: string | null };

/** What a list is asked for, wherever one is made or changed. */
export function useListFields(list?: Start) {
  const id = useId();
  const usual = useUsualVisibility();
  const [visibility, setVisibility] = useState<Visibility>(list?.visibility ?? usual);
  const [mediaTypes, setMediaTypes] = useState<MediaType[]>(list?.mediaTypes ?? []);

  const read = (form: HTMLFormElement): ListDetails => {
    const typed = new FormData(form);
    return {
      name: String(typed.get("name")).trim(),
      description: String(typed.get("description")),
      visibility,
      mediaTypes,
    };
  };

  const fields = (
    <>
      <div className="field">
        <label htmlFor={`${id}-name`}>Name</label>
        <Input
          id={`${id}-name`}
          name="name"
          required
          maxLength={100}
          autoComplete="off"
          defaultValue={list?.name}
          placeholder="Rainy-day rewatches"
        />
      </div>
      <div className="field">
        <label htmlFor={`${id}-description`}>
          Description <span className="hint">(optional)</span>
        </label>
        <Textarea
          id={`${id}-description`}
          name="description"
          className="textarea--short"
          maxLength={500}
          defaultValue={list?.description ?? ""}
        />
      </div>
      <div className="field">
        <span id={`${id}-for`}>What can go in it</span>
        <MediaPicks labelledBy={`${id}-for`} value={mediaTypes} onChange={setMediaTypes} anything />
      </div>
      <div className="field">
        <span id={`${id}-visibility`}>Who can see it</span>
        <Segmented
          labelledBy={`${id}-visibility`}
          options={VISIBILITY_CHOICES}
          value={visibility}
          onChange={setVisibility}
        />
      </div>
    </>
  );

  return { fields, read };
}
