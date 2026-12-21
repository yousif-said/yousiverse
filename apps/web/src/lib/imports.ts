import type { RouterOutputs } from "@yousiverse/api";

export type ImportSource = RouterOutputs["imports"]["get"]["source"];
export type ImportProgress = RouterOutputs["imports"]["get"]["progress"];

type SourceInfo = {
  name: string;
  steps: string[];
};

export const SOURCES: Record<ImportSource, SourceInfo> = {
  letterboxd: {
    name: "Letterboxd",
    steps: [
      "Sign in on letterboxd.com and open Settings",
      "Select Data, then Export Your Data",
      "Upload the downloaded .zip (or ratings.csv / watched.csv / watchlist.csv inside)",
    ],
  },
  imdb: {
    name: "IMDb",
    steps: [
      "Sign in on imdb.com and open Your Ratings or Your Watchlist",
      "Select the Export button to generate a CSV",
      "Open Your Exports and download the CSV file",
    ],
  },
  goodreads: {
    name: "Goodreads",
    steps: [
      "Sign in on goodreads.com and open My Books",
      "Under Tools in the left sidebar, select Import and export",
      "Select Export Library and download goodreads_library_export.csv",
    ],
  },
  storygraph: {
    name: "StoryGraph",
    steps: [
      "Sign in on app.thestorygraph.com and open Manage Account",
      "Select Manage Your Data",
      "Select Export StoryGraph Library and generate your export",
      "Download the CSV file once ready",
    ],
  },
  steam: {
    name: "Steam",
    steps: [
      "Open Steam, then Edit Profile → Privacy Settings",
      "Set Game details to Public",
      "Paste your Steam profile URL or 17-digit SteamID64 below",
    ],
  },
  trakt: {
    name: "Trakt",
    steps: [
      "Open Trakt Settings",
      "Make sure your profile is not set to Private",
      "Enter your public Trakt username below",
    ],
  },
};

export const IMPORT_SOURCES = Object.keys(SOURCES) as ImportSource[];

type ProfileField = { label: string; placeholder: string; hint?: string };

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

export function unmatchedCount(progress: ImportProgress): number {
  return progress.not_found + progress.failed;
}
