import {
  type ExternalIdKind,
  type LibraryStatus,
  MAX_RATING,
  type MediaType,
} from "@yousiverse/db/schema";

export type ImportRow = {
  type: MediaType;
  title: string;
  year: number | null;
  creator: string | null;
  externalId: string | null;
  externalKind: ExternalIdKind | null;
  status: LibraryStatus | null;

  rating: number | null;
  review: string | null;

  finishedOn?: string | null;
};

export type ParsedImport = {
  rows: ImportRow[];

  skipped: number;
};

export class ImportFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportFileError";
  }
}

const MAX_REVIEW_LENGTH = 10_000;

export function toQuarterPoints(value: string | null, scaleMax: 5 | 10): number | null {
  const rating = Number(value);
  if (!value || !Number.isFinite(rating) || rating <= 0 || rating > scaleMax) return null;
  return Math.round((rating / scaleMax) * MAX_RATING);
}

export function toYear(value: string | null): number | null {
  const year = Number(value);
  return value && Number.isInteger(year) && year > 1000 && year < 3000 ? year : null;
}

export function toDay(value: string | null): string | null {
  const match = /^(\d{4})[-/](\d{2})[-/](\d{2})/.exec(value?.trim() ?? "");
  if (!match) return null;
  const day = `${match[1]}-${match[2]}-${match[3]}`;
  return Number.isNaN(Date.parse(day)) ? null : day;
}

export function toReview(value: string | null): string | null {
  const review = value?.trim().slice(0, MAX_REVIEW_LENGTH);
  return review || null;
}

const STATUS_RANK: Record<LibraryStatus, number> = {
  want: 0,
  dropped: 1,
  in_progress: 2,
  finished: 3,
};

export function mergeRows(earlier: ImportRow, later: ImportRow): ImportRow {
  const status =
    earlier.status && later.status
      ? STATUS_RANK[later.status] >= STATUS_RANK[earlier.status]
        ? later.status
        : earlier.status
      : (later.status ?? earlier.status);
  return {
    ...earlier,
    year: later.year ?? earlier.year,
    creator: later.creator ?? earlier.creator,
    externalId: later.externalId ?? earlier.externalId,
    externalKind: later.externalKind ?? earlier.externalKind,
    status,
    rating: later.rating ?? earlier.rating,
    review: later.review ?? earlier.review,
    finishedOn: later.finishedOn ?? earlier.finishedOn,
  };
}

export class RowCollection {
  private readonly rows = new Map<string, ImportRow>();

  add(key: string, row: ImportRow) {
    const existing = this.rows.get(key);
    this.rows.set(key, existing ? mergeRows(existing, row) : row);
  }

  toArray(): ImportRow[] {
    return [...this.rows.values()];
  }
}
