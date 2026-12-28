"use client";

import { useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@yousiverse/ui/components/dialog";
import { cn } from "cn";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Score } from "@/components/media/score";
import { moved, useRowDrag } from "@/components/together/use-row-drag";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";
import { rankedByRating } from "./episodes-season";

type Season = { id: string; name: string; rating: number | null };

type Props = {
  show: { mediaId: string; title: string };
  /** The stored order, favorite first; empty until a person makes one. */
  ranking: string[];
  seasons: Season[];
};

export function RankSeasonsButton(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="btn btn--soft btn--sm">
          <Icon name="sort" size="sm" />
          {props.ranking.length > 0 ? "Edit ranking" : "Rank seasons"}
        </button>
      </DialogTrigger>
      <DialogContent className="dialog--form">
        <Ranking {...props} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function Ranking({ show, ranking, seasons, onSaved }: Props & { onSaved: () => void }) {
  const trpc = useTRPC();
  const router = useRouter();
  const save = useMutation(trpc.ratings.rankSeasons.mutationOptions());
  const byId = new Map(seasons.map((season) => [season.id, season]));
  const [order, setOrder] = useState(() =>
    ranking.length > 0 ? ranking.filter((id) => byId.has(id)) : rankedByRating(seasons),
  );
  const [said, setSaid] = useState("");
  const listRef = useRef<HTMLOListElement>(null);
  const { held, grip, letGo, shiftOf } = useRowDrag(listRef, move);
  const left = seasons.filter(({ id }) => !order.includes(id));
  const unchanged = order.join() === ranking.join();

  function move(from: number, to: number, control?: HTMLElement) {
    const id = order[from];
    if (!id || to < 0 || to >= order.length || to === from) return;
    setOrder(moved(order, from, to));
    setSaid(`${byId.get(id)?.name} is now number ${to + 1}`);
    // Moving a row in the page takes the focus from the control that moved it.
    if (control) requestAnimationFrame(() => control.focus());
  }

  async function submit() {
    try {
      await save.mutateAsync({ mediaId: show.mediaId, seasonIds: order });
    } catch {
      return;
    }
    toast("Ranking saved");
    router.refresh();
    onSaved();
  }

  return (
    <>
      <div>
        <span className="label">{show.title}</span>
        <DialogTitle className="mt-1">Rank the seasons</DialogTitle>
        <DialogDescription className="mt-2">
          {order.length === 0 ? "Pick your favorite first" : "Drag to reorder, favorite first"}
        </DialogDescription>
      </div>
      {order.length > 0 && (
        <ol className={cn("order", held && "order--moving")} ref={listRef}>
          {order.map((id, index) => {
            const season = byId.get(id);
            if (!season) return null;
            return (
              <li
                key={id}
                className={cn("order__row", index === held?.from && "order__row--held")}
                style={{ transform: shiftOf(index) }}
              >
                <button
                  type="button"
                  className="rank__grip"
                  aria-label={`Move ${season.name}, number ${index + 1}, with the arrow keys`}
                  {...grip(index)}
                  onKeyDown={(event) => {
                    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                    event.preventDefault();
                    letGo();
                    move(
                      index,
                      event.key === "ArrowUp" ? index - 1 : index + 1,
                      event.currentTarget,
                    );
                  }}
                >
                  <Icon name="grip" />
                </button>
                <span className="season-row__n">{index + 1}</span>
                <b className="order__name">{season.name}</b>
                <Score value={season.rating} />
                <span className="order__moves">
                  <button
                    type="button"
                    className="iconbtn iconbtn--sm"
                    disabled={index === 0}
                    aria-label={`Move ${season.name} up`}
                    onClick={(event) => move(index, index - 1, event.currentTarget)}
                  >
                    <Icon name="chev-l" size="sm" className="rotate-90" />
                  </button>
                  <button
                    type="button"
                    className="iconbtn iconbtn--sm"
                    disabled={index === order.length - 1}
                    aria-label={`Move ${season.name} down`}
                    onClick={(event) => move(index, index + 1, event.currentTarget)}
                  >
                    <Icon name="chev-r" size="sm" className="rotate-90" />
                  </button>
                </span>
                <button
                  type="button"
                  className="iconbtn iconbtn--sm"
                  aria-label={`Take ${season.name} out of the ranking`}
                  onClick={() => setOrder(order.filter((each) => each !== id))}
                >
                  <Icon name="x" size="sm" />
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {left.length > 0 && (
        <div className="order__left">
          {order.length > 0 && <span className="label">Not ranked yet</span>}
          <div className="choose">
            {left.map((season) => (
              <button
                key={season.id}
                type="button"
                className="choose__one choose__one--type"
                onClick={() => {
                  setOrder([...order, season.id]);
                  setSaid(`${season.name} is number ${order.length + 1}`);
                }}
              >
                <Icon name="plus" size="sm" />
                {season.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <span className="sr-only" aria-live="polite">
        {said}
      </span>
      {save.isError && (
        <p role="alert" className="error">
          Couldn't save your ranking. Try again.
        </p>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <button type="button" className="btn btn--ghost">
            Cancel
          </button>
        </DialogClose>
        <button
          type="button"
          className="btn btn--primary"
          disabled={unchanged || save.isPending}
          onClick={submit}
        >
          Save
        </button>
      </DialogFooter>
    </>
  );
}
