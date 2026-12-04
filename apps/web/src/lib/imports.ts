import type { RouterOutputs } from "@yousiverse/api";

export type ImportSource = RouterOutputs["imports"]["get"]["source"];
export type ImportProgress = RouterOutputs["imports"]["get"]["progress"];

type SourceInfo = {
  name: string;
  /** Step one, as short steps: getting the export, or opening the profile up to be read. */
  steps: string[];
};

/** Every service an import can come from, in the order they are offered. */
export const SOURCES: Record<ImportSource, SourceInfo> = {
  letterboxd: {
    name: "Letterboxd",
    steps: ["Open Settings", "Select Data", "Select Export your data"],
  },
  imdb: {
    name: "IMDb",
    steps: [
      "Open Your ratings or Your watchlist",
      "Select Export",
      "Download the file from your Exports page",
    ],
  },
  goodreads: {
    name: "Goodreads",
    steps: ["Open My Books", "Select Import and export", "Select Export library"],
  },
  storygraph: {
    name: "StoryGraph",
    steps: [
      "Open Manage account",
      "Select Manage your data",
      "Select Export StoryGraph library",
      "Download the file from the link",
    ],
  },
  steam: {
    name: "Steam",
    steps: ["Open Edit profile", "Select Privacy settings", "Set Game details to Public"],
  },
  trakt: {
    name: "Trakt",
    steps: ["Open Settings", "Turn off Private"],
  },
};

export const IMPORT_SOURCES = Object.keys(SOURCES) as ImportSource[];

type ProfileField = { label: string; placeholder: string; hint?: string };

/** The services read from a public profile instead of exported files, and how to name it. */
export const PROFILE_FIELDS: Record<"steam" | "trakt", ProfileField> = {
  steam: {
    label: "Steam profile address or ID",
    placeholder: "steamcommunity.com/id/yourname",
    hint: "Paste your profile's address or your 17-digit Steam ID.",
  },
  trakt: { label: "Trakt username", placeholder: "yourname" },
};

export type ProfileSource = keyof typeof PROFILE_FIELDS;
export type FileSource = Exclude<ImportSource, ProfileSource>;

export function isFileSource(source: ImportSource): source is FileSource {
  return !(source in PROFILE_FIELDS);
}

/** Titles an import could not add: nothing in the catalog matched with confidence. */
export function unmatchedCount(progress: ImportProgress): number {
  return progress.not_found + progress.failed;
}
