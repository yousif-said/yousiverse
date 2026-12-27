"use client";

import { DialogContent, DialogTitle } from "@yousiverse/ui/components/dialog";
import { useRef } from "react";
import { Icon } from "@/components/ui/icon";
import { arrowKeys, TourStep } from "./tour-step";

type DialogProps = {
  index: number;
  onGo: (step: number) => void;
  onClose: () => void;
  onClosed: () => void;
  onTry: (step: number) => void;
};

export function TourDialog({ index, onGo, onClose, onClosed, onTry }: DialogProps) {
  const nextRef = useRef<HTMLButtonElement>(null);

  return (
    <DialogContent
      className="tour"
      onKeyDown={arrowKeys(index, onGo)}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        nextRef.current?.focus();
      }}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        onClosed();
      }}
    >
      <DialogTitle className="sr-only">Tour of Yousiverse</DialogTitle>
      <button
        type="button"
        className="iconbtn iconbtn--sm tour__close"
        aria-label="Close the tour"
        onClick={onClose}
      >
        <Icon name="x" size="sm" />
      </button>
      <TourStep
        index={index}
        onGo={onGo}
        onTry={onTry}
        nextRef={nextRef}
        finish={
          <button type="button" className="btn btn--primary" onClick={onClose}>
            Done
          </button>
        }
      />
    </DialogContent>
  );
}
