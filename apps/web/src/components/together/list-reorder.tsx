"use client";

import { useMutation } from "@tanstack/react-query";
import { cn } from "cn";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

const EDGE = 90;
const SCROLL_STEP = 10;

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

type Held = { from: number; to: number; by: number; height: number };
type Grab = { pointerY: number; startedAt: number; middles: number[] };

const moved = <Item,>(items: Item[], from: number, to: number): Item[] => {
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};

/** A list's rows in its owner's order: dragged by the grip, or moved with arrow keys or the buttons. */
export function ReorderRows({ listId, rows, rest }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const reorder = useMutation(trpc.lists.reorder.mutationOptions());
  const [order, setOrder] = useState(() => rows.map((row) => row.mediaId));
  const [held, setHeld] = useState<Held>();
  const [said, setSaid] = useState("");
  const listRef = useRef<HTMLOListElement>(null);
  const grab = useRef<Grab>(null);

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

  function follow() {
    const { current } = grab;
    if (!current) return;
    const by = current.pointerY + window.scrollY - current.startedAt;
    setHeld((was) => {
      if (!was) return was;
      const middle = (current.middles[was.from] ?? 0) + by;
      const to = current.middles.filter(
        (other, index) => index !== was.from && other < middle,
      ).length;
      return { ...was, by, to };
    });
  }

  const isHeld = held !== undefined;
  useEffect(() => {
    if (!isHeld) return;
    let frame = 0;
    const scroll = () => {
      const y = grab.current?.pointerY ?? EDGE;
      if (y < EDGE) window.scrollBy({ top: -SCROLL_STEP, behavior: "instant" });
      if (y > window.innerHeight - EDGE) window.scrollBy({ top: SCROLL_STEP, behavior: "instant" });
      frame = requestAnimationFrame(scroll);
    };
    frame = requestAnimationFrame(scroll);
    return () => cancelAnimationFrame(frame);
  }, [isHeld]);

  useEffect(() => {
    if (!isHeld) return;
    window.addEventListener("scroll", follow);
    return () => window.removeEventListener("scroll", follow);
  });

  function take(event: React.PointerEvent<HTMLButtonElement>, index: number) {
    if (event.button !== 0 || reorder.isPending || !listRef.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const boxes = [...listRef.current.children].map((row) => row.getBoundingClientRect());
    grab.current = {
      pointerY: event.clientY,
      startedAt: event.clientY + window.scrollY,
      middles: boxes.map((box) => box.top + window.scrollY + box.height / 2),
    };
    setHeld({ from: index, to: index, by: 0, height: boxes[index]?.height ?? 0 });
  }

  function drop() {
    grab.current = null;
    setHeld(undefined);
    if (held) void move(held.from, held.to);
  }

  function letGo() {
    grab.current = null;
    setHeld(undefined);
  }

  function shiftOf(index: number): string | undefined {
    if (!held) return undefined;
    if (index === held.from) return `translateY(${held.by}px)`;
    if (index > held.from && index <= held.to) return `translateY(${-held.height}px)`;
    if (index < held.from && index >= held.to) return `translateY(${held.height}px)`;
    return undefined;
  }

  const byId = new Map(rows.map((row) => [row.mediaId, row]));
  return (
    <>
      <ol className={cn("list-rows", isHeld && "list-rows--moving")} ref={listRef}>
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
                onPointerDown={(event) => take(event, index)}
                onPointerMove={(event) => {
                  if (!grab.current) return;
                  grab.current.pointerY = event.clientY;
                  follow();
                }}
                onPointerUp={drop}
                onPointerCancel={letGo}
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
                <Icon name="grip" size="sm" />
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
