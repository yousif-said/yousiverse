"use client";

import { useMutation } from "@tanstack/react-query";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@yousiverse/ui/components/dropdown-menu";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useStatus } from "@/components/media/use-status";
import { useUsualVisibility } from "@/components/ui/first-save";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { type LibraryEntry, STATUS_ICONS, statusesFor, statusLabel } from "@/lib/library";
import type { MediaType } from "@/lib/media";
import { isVisibility, VISIBILITIES, VISIBILITY, type Visibility } from "@/lib/visibility";
import { useTRPC } from "@/trpc/client";

type Props = {
  mediaId: string;
  type: MediaType;
  title: string;
  entry: Pick<LibraryEntry, "status" | "visibility"> | null;
  unreleased: boolean;
  children?: React.ReactNode;
};

export function StatusControl({ mediaId, type, title, entry, unreleased, children }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const usual = useUsualVisibility();
  const { status, busy, choose, takeOut, dialog } = useStatus({
    mediaId,
    type,
    title,
    status: entry?.status ?? null,
  });
  const stored = entry?.visibility ?? usual;
  const [visibility, setVisibility] = useState(stored);
  useEffect(() => setVisibility(stored), [stored]);
  const save = useMutation(trpc.library.save.mutationOptions());

  async function showTo(next: Visibility) {
    if (!status || next === visibility) return;
    setVisibility(next);
    try {
      await save.mutateAsync({ mediaId, status, visibility: next });
    } catch {
      setVisibility(visibility);
      toast("Couldn't change who can see this. Try again.", { failed: true });
      return;
    }
    toast(`Visible to: ${VISIBILITY[next].label.toLowerCase()}`);
    router.refresh();
  }

  return (
    <>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be laid out as this strip. */}
      <div
        className="status"
        role="group"
        aria-label={status ? "In your library" : "Add to your library"}
      >
        {statusesFor(unreleased, status).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={status === option}
            disabled={busy}
            onClick={() => void choose(option)}
          >
            <Icon name={STATUS_ICONS[option]} />
            {statusLabel(option, type)}
          </button>
        ))}
      </div>
      <div className="hero__more">
        {children}
        {status && (
          <>
            <DropdownMenu>
              <DropdownMenuTrigger
                className="btn btn--ghost btn--sm hero__vis"
                aria-label={`Who can see this in your library: ${VISIBILITY[visibility].label}`}
              >
                <Icon name={VISIBILITY[visibility].icon} size="sm" />
                {VISIBILITY[visibility].label}
                <Icon name="chev-d" size="sm" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuLabel>Who can see this in your library</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={visibility}
                  onValueChange={(value) => {
                    if (isVisibility(value)) void showTo(value);
                  }}
                >
                  {VISIBILITIES.map((option) => (
                    <DropdownMenuRadioItem key={option} value={option}>
                      <Icon name={VISIBILITY[option].icon} />
                      {VISIBILITY[option].label}
                      {option === visibility && <Icon name="check" />}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              aria-label="Remove from your library"
              disabled={busy}
              onClick={() => void takeOut()}
            >
              Remove
            </button>
          </>
        )}
      </div>
      {dialog}
    </>
  );
}
