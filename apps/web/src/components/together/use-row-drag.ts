"use client";

import { type RefObject, useEffect, useRef, useState } from "react";

const EDGE = 90;
const SCROLL_STEP = 10;

type Held = { from: number; to: number; by: number; height: number };
type Grab = { pointerY: number; startedAt: number; middles: number[] };

export const moved = <Item>(items: Item[], from: number, to: number): Item[] => {
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};

/** Dragging the rows of a list by a grip, on a page or in a dialog, which scrolls at its edges. */
export function useRowDrag(
  listRef: RefObject<HTMLElement | null>,
  onDrop: (from: number, to: number) => void,
) {
  const [held, setHeld] = useState<Held>();
  const grab = useRef<Grab>(null);
  const isHeld = held !== undefined;

  const dialog = () => listRef.current?.closest<HTMLElement>(".dialog") ?? null;
  const scrolled = () => dialog()?.scrollTop ?? window.scrollY;

  function follow() {
    const { current } = grab;
    if (!current) return;
    const by = current.pointerY + scrolled() - current.startedAt;
    setHeld((was) => {
      if (!was) return was;
      const middle = (current.middles[was.from] ?? 0) + by;
      const to = current.middles.filter(
        (other, index) => index !== was.from && other < middle,
      ).length;
      return { ...was, by, to };
    });
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: what scrolls does not change while a row is held.
  useEffect(() => {
    if (!isHeld) return;
    const box = dialog();
    const { top, bottom } = box?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight };
    let frame = 0;
    const scroll = () => {
      const y = grab.current?.pointerY ?? top + EDGE;
      const by = y < top + EDGE ? -SCROLL_STEP : y > bottom - EDGE ? SCROLL_STEP : 0;
      if (by) (box ?? window).scrollBy({ top: by, behavior: "instant" });
      frame = requestAnimationFrame(scroll);
    };
    frame = requestAnimationFrame(scroll);
    return () => cancelAnimationFrame(frame);
  }, [isHeld]);

  useEffect(() => {
    if (!isHeld) return;
    const box = dialog() ?? window;
    box.addEventListener("scroll", follow);
    return () => box.removeEventListener("scroll", follow);
  });

  function letGo() {
    grab.current = null;
    setHeld(undefined);
  }

  const grip = (index: number, disabled = false) => ({
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || disabled || !listRef.current) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const boxes = [...listRef.current.children].map((row) => row.getBoundingClientRect());
      grab.current = {
        pointerY: event.clientY,
        startedAt: event.clientY + scrolled(),
        middles: boxes.map((box) => box.top + scrolled() + box.height / 2),
      };
      setHeld({ from: index, to: index, by: 0, height: boxes[index]?.height ?? 0 });
    },
    onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
      if (!grab.current) return;
      grab.current.pointerY = event.clientY;
      follow();
    },
    onPointerUp: () => {
      letGo();
      if (held) onDrop(held.from, held.to);
    },
    onPointerCancel: letGo,
  });

  function shiftOf(index: number): string | undefined {
    if (!held) return undefined;
    if (index === held.from) return `translateY(${held.by}px)`;
    if (index > held.from && index <= held.to) return `translateY(${-held.height}px)`;
    if (index < held.from && index >= held.to) return `translateY(${held.height}px)`;
    return undefined;
  }

  return { held, grip, letGo, shiftOf };
}
