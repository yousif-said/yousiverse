"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { SectionHead } from "@/components/ui/section-head";
import { type ImportProgress, unmatchedCount } from "@/lib/imports";
import { useTRPC } from "@/trpc/client";

type Props = {
  importId: string;
  sourceName: string;
  initialProgress: ImportProgress;
  children?: React.ReactNode;
};

const RETRY_DELAY_MS = 5000;
const MAX_RETRIES = 6;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const count = (value: number) => value.toLocaleString("en-US");

export function ImportRun({ importId, sourceName, initialProgress, children }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const [progress, setProgress] = useState(initialProgress);
  const [lastKnown, setLastKnown] = useState(initialProgress);
  if (initialProgress !== lastKnown) {
    setLastKnown(initialProgress);
    setProgress(initialProgress);
  }
  const [stalled, setStalled] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { mutateAsync } = useMutation(trpc.imports.process.mutationOptions());
  const process = useRef(mutateAsync);
  process.current = mutateAsync;

  const waiting = initialProgress.pending > 0;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` restarts the loop on "Try again".
  useEffect(() => {
    if (!waiting) return;
    let cancelled = false;

    (async () => {
      let retries = 0;
      while (!cancelled) {
        const result = await process.current({ id: importId }).catch((error: unknown) => {
          console.warn("A step of the import did not go through. It will be tried again.", error);
          return null;
        });
        if (cancelled) return;
        if (result) setProgress(result.progress);

        if (result && !result.paused) {
          retries = 0;
          if (result.progress.pending === 0) {
            router.refresh();
            return;
          }
        } else if (++retries > MAX_RETRIES) {
          setStalled(true);
          return;
        } else {
          await wait(RETRY_DELAY_MS);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [importId, waiting, attempt]);

  const done = progress.total - progress.pending;
  const finished = progress.pending === 0;
  const state = finished
    ? { heading: `${sourceName} import finished`, sub: "Existing titles weren't changed" }
    : stalled
      ? {
          heading: `${sourceName} import paused`,
          sub: "Progress is saved. Retrying resumes where it left off.",
        }
      : {
          heading: `Importing from ${sourceName}`,
          sub: "Matching runs while this page is open and resumes if you come back",
        };

  return (
    <section className="section" aria-labelledby="import-state">
      <SectionHead id="import-state" title={state.heading} sub={state.sub} />
      <div
        className="bar"
        role="progressbar"
        aria-label="Titles matched"
        aria-valuemin={0}
        aria-valuemax={progress.total}
        aria-valuenow={done}
        aria-valuetext={`${count(done)} of ${count(progress.total)} titles`}
        style={
          { "--v": (done / progress.total) * 100, height: 6, marginBottom: 22 } as CSSProperties
        }
      >
        <i />
      </div>
      <div className="counts">
        <div>
          <b>{count(progress.imported)}</b>
          <span>Added to your library</span>
        </div>
        <div>
          <b>{count(progress.already)}</b>
          <span>Already in your library, unchanged</span>
        </div>
        <div>
          <b>{count(unmatchedCount(progress))}</b>
          <span>Couldn't be matched</span>
        </div>
      </div>
      <p className="sr-only" role="status">
        {(finished || stalled) && state.heading}
      </p>
      {stalled && (
        <div className="startbar">
          <button
            type="button"
            className="btn btn--soft"
            onClick={() => {
              setStalled(false);
              setAttempt((current) => current + 1);
            }}
          >
            Try again
          </button>
          <p role="alert" className="error">
            Couldn't reach the import source. Your progress is saved.
          </p>
        </div>
      )}
      {finished && children}
    </section>
  );
}
