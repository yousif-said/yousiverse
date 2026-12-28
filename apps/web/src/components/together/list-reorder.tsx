"use client";

import { useMutation } from "@tanstack/react-query";
import { cn } from "cn";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";
import { moved, useRowDrag } from "./use-row-drag";

type Row = {
  mediaId: string;
  title: string;
  about: React.ReactNode;
  actions: React.ReactNode;
};

type Props = {
  listId: string;
  rows: Row[];
  /** What comes after the rows shown, which keeps its place. */
  rest: string[];
};

/** A list's rows in its owner's order: dragged by the grip, or moved with arrow keys or the buttons. */
export function ReorderRows({ listId, rows, rest }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const reorder = useMutation(trpc.lists.reorder.mutationOptions());
  const [order, setOrder] = useState(() => rows.map((row) => row.mediaId));
  const [said, setSaid] = useState("");
  const listRef = useRef<HTMLOListElement>(null);
  const { held, grip, letGo, shiftOf } = useRowDrag(listRef, move);

  const given = rows.map((row) => row.mediaId).join();
  const [lastGiven, setLastGiven] = useState(given);
  if (given !== lastGiven) {
    setLastGiven(given);
    setOrder(rows.map((row) => row.mediaId));
  }

  async function move(from: number, to: number, control?: HTMLElement) {
    if (to < 0 || to >= order.length || to === from || reorder.isPending) return;
    const next = moved(order, from, to);
    const title = rows.find((row) => row.mediaId === order[from])?.title;
    setOrder(next);
    // Moving a row in the page takes the focus from the control that moved it.
    if (control) requestAnimationFrame(() => control.focus());
    try {
      await reorder.mutateAsync({ listId, mediaIds: [...next, ...rest] });
      setSaid(`${title} is now number ${to + 1}`);
      router.refresh();
    } catch {
      setOrder(order);
      toast("Couldn't reorder the list. Try again.", { failed: true });
    }
  }

  const byId = new Map(rows.map((row) => [row.mediaId, row]));
  return (
    <>
      <ol className={cn("list-rows", held && "list-rows--moving")} ref={listRef}>
        {order.map((mediaId, index) => {
          const row = byId.get(mediaId);
          if (!row) return null;
          return (
            <li
              key={mediaId}
              className={cn("rank rank--moves", index === held?.from && "rank--held")}
              style={{ transform: shiftOf(index) }}
            >
              <button
                type="button"
                className="rank__grip"
                aria-label={`Move ${row.title}, number ${index + 1}, with the arrow keys`}
                {...grip(index, reorder.isPending)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") letGo();
                  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                  event.preventDefault();
                  void move(
                    index,
                    event.key === "ArrowUp" ? index - 1 : index + 1,
                    event.currentTarget,
                  );
                }}
              >
                <Icon name="grip" />
              </button>
              <span className="rank__n">{index + 1}</span>
              {row.about}
              <div className="row__end">
                <span className="rank__moves">
                  <button
                    type="button"
                    className="iconbtn iconbtn--sm"
                    disabled={index === 0}
                    aria-label={`Move ${row.title} up`}
                    onClick={(event) => move(index, index - 1, event.currentTarget)}
                  >
                    <Icon name="chev-l" size="sm" className="rotate-90" />
                  </button>
                  <button
                    type="button"
                    className="iconbtn iconbtn--sm"
                    disabled={index === order.length - 1}
                    aria-label={`Move ${row.title} down`}
                    onClick={(event) => move(index, index + 1, event.currentTarget)}
                  >
                    <Icon name="chev-r" size="sm" className="rotate-90" />
                  </button>
                </span>
                {row.actions}
              </div>
            </li>
          );
        })}
      </ol>
      <span className="sr-only" aria-live="polite">
        {said}
      </span>
    </>
  );
}
