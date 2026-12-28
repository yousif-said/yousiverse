"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@yousiverse/ui/components/dialog";
import { Input } from "@yousiverse/ui/components/input";
import { useId, useState } from "react";
import { Medium } from "@/components/media/medium";
import { Icon } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/ui/toast";
import type { MediaType } from "@/lib/media";
import { useTRPC } from "@/trpc/client";

type Picked = {
  type: MediaType;
  providerId: string;
  title: string;
  releaseYear: number | null;
};

type LinkKind = "adaptation_of" | "sequel_of" | "same_franchise";

const KIND_OPTIONS: { value: LinkKind; label: string }[] = [
  { value: "same_franchise", label: "Same franchise" },
  { value: "adaptation_of", label: "Adaptation" },
  { value: "sequel_of", label: "Sequel" },
];

function TitlePicker({
  label,
  picked,
  onPick,
}: {
  label: string;
  picked: Picked | null;
  onPick: (value: Picked | null) => void;
}) {
  const trpc = useTRPC();
  const id = useId();
  const [query, setQuery] = useState("");
  const trimmed = query.trim();
  const found = useQuery({
    ...trpc.catalog.search.queryOptions({ query: trimmed }),
    enabled: !picked && trimmed.length >= 2,
  });

  if (picked) {
    return (
      <div className="field">
        <span className="label">{label}</span>
        <div className="picked-title">
          <Medium type={picked.type} label={false} />
          <span className="min-w-0 truncate font-medium">{picked.title}</span>
          {picked.releaseYear && <span className="mono hint">{picked.releaseYear}</span>}
          <button
            type="button"
            className="iconbtn iconbtn--sm ml-auto"
            aria-label={`Clear ${label}`}
            onClick={() => {
              onPick(null);
              setQuery("");
            }}
          >
            <Icon name="x" size="sm" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Input
        id={id}
        type="search"
        value={query}
        placeholder="Search titles…"
        autoComplete="off"
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      {trimmed.length >= 2 && found.data && found.data.results.length > 0 && (
        <ul className="rows rows--scroll">
          {found.data.results.slice(0, 6).map((item) => (
            <li key={`${item.type}:${item.providerId}`}>
              <button
                type="button"
                className="row w-full text-left"
                style={{ gridTemplateColumns: "auto minmax(0, 1fr) auto" }}
                onClick={() =>
                  onPick({
                    type: item.type,
                    providerId: item.providerId,
                    title: item.title,
                    releaseYear: item.releaseYear,
                  })
                }
              >
                <Medium type={item.type} label={false} />
                <span className="row__title truncate">{item.title}</span>
                <span className="mono hint">{item.releaseYear ?? ""}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function SuggestUniverseDialog() {
  const trpc = useTRPC();
  const kindId = useId();
  const franchiseId = useId();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState<Picked | null>(null);
  const [to, setTo] = useState<Picked | null>(null);
  const [kind, setKind] = useState<LinkKind>("same_franchise");
  const [franchise, setFranchise] = useState("");
  const [problem, setProblem] = useState<string>();
  const suggest = useMutation(trpc.links.suggest.mutationOptions());

  function reset() {
    setFrom(null);
    setTo(null);
    setKind("same_franchise");
    setFranchise("");
    setProblem(undefined);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!from || !to) return;
    setProblem(undefined);
    try {
      await suggest.mutateAsync({
        fromType: from.type,
        fromProviderId: from.providerId,
        toType: to.type,
        toProviderId: to.providerId,
        toTitle: to.title,
        kind,
        franchise: franchise.trim() || undefined,
      });
      toast("Suggestion sent for review");
      setOpen(false);
      reset();
    } catch (error) {
      const tooMany = (error as { data?: { code?: string } }).data?.code === "TOO_MANY_REQUESTS";
      setProblem(
        tooMany
          ? "You have many suggestions waiting. Try again once some are reviewed."
          : "Could not send suggestion. Pick two different titles and try again.",
      );
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        <button type="button" className="btn btn--soft">
          <Icon name="plus" />
          Suggest a Youniverse
        </button>
      </DialogTrigger>
      <DialogContent className="dialog--form">
        <form onSubmit={submit} className="contents">
          <div>
            <DialogTitle>Suggest a Youniverse</DialogTitle>
            <DialogDescription>Link two connected titles across any media</DialogDescription>
          </div>
          <TitlePicker label="First title" picked={from} onPick={setFrom} />
          <TitlePicker label="Connected title" picked={to} onPick={setTo} />
          <div className="field">
            <span id={kindId}>How they connect</span>
            <Segmented labelledBy={kindId} options={KIND_OPTIONS} value={kind} onChange={setKind} />
          </div>
          <div className="field">
            <label htmlFor={franchiseId}>
              Youniverse name <span className="hint">(optional)</span>
            </label>
            <Input
              id={franchiseId}
              value={franchise}
              maxLength={80}
              placeholder="Dune, The Last of Us…"
              onChange={(event) => setFranchise(event.currentTarget.value)}
            />
          </div>
          {problem && (
            <p role="alert" className="error">
              {problem}
            </p>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <button type="button" className="btn btn--ghost">
                Cancel
              </button>
            </DialogClose>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={!from || !to || suggest.isPending}
            >
              Send suggestion
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
