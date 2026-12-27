"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@yousiverse/ui/components/dropdown-menu";
import { Icon } from "@/components/ui/icon";
import { isAwaited } from "@/lib/days";
import {
  isLibraryStatus,
  type LibraryStatus,
  STATUS_ICONS,
  statusesFor,
  statusLabel,
} from "@/lib/library";
import type { MediaType } from "@/lib/media";
import { useStatus } from "./use-status";

type Props = {
  mediaId?: string;
  type: MediaType;
  providerId?: string;
  title: string;
  status?: LibraryStatus | null;
  releaseDate: string | null;
  releaseYear?: number | null;
  variant?: "card" | "button";
};

export function StatusMenu({
  mediaId,
  type,
  providerId,
  title,
  status: stored = null,
  releaseDate,
  releaseYear,
  variant = "card",
}: Props) {
  const { status, busy, choose, takeOut, dialog } = useStatus({
    mediaId,
    type,
    providerId,
    title,
    status: stored,
  });
  const label = status ? statusLabel(status, type) : "Add";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          className={
            variant === "button" ? "btn btn--sm btn--soft" : "card__menu card__menu--status"
          }
          data-held={status ? "" : undefined}
          disabled={busy}
          aria-label={
            status ? `${label} · Change status for ${title}` : `Add ${title} to your library`
          }
        >
          <Icon name={status ? STATUS_ICONS[status] : "plus"} size="sm" />
          {variant === "button" && (
            <>
              {label}
              <Icon name="chev-d" size="sm" />
            </>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>{status ? "Move to" : "Add to library"}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={status ?? ""}
            onValueChange={(value) => {
              if (isLibraryStatus(value)) void choose(value);
            }}
          >
            {statusesFor(isAwaited({ type, releaseDate, releaseYear }), status).map((option) => (
              <DropdownMenuRadioItem key={option} value={option}>
                <Icon name={STATUS_ICONS[option]} />
                {statusLabel(option, type)}
                {option === status && <Icon name="check" />}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          {status && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => void takeOut()}>
                <Icon name="trash" />
                Remove from library
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog}
    </>
  );
}
