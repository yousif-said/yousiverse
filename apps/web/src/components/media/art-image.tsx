"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  src: string;
  priority: boolean;
  /** Written in the picture's place when it cannot be shown. A show's name is already there. */
  title: string | null;
};

/** How long a picture near the screen may take before the title stands in for it. */
const SLOW_AFTER_MS = 3000;

/**
 * A title's picture. A provider's image host can be down or hang while the app is up, so a
 * picture that fails, or is still not here after a few seconds, gives way to the title set in
 * type, as for a title with no picture at all. A slow one still takes its place if it arrives.
 */
export function ArtImage({ src, priority, title }: Props) {
  const image = useRef<HTMLImageElement>(null);
  const [state, setState] = useState<"expected" | "slow" | "failed">("expected");

  useEffect(() => {
    const picture = image.current;
    if (!picture || picture.complete) {
      // A picture can fail before the page is interactive, when `onError` is not listening yet.
      if (picture?.naturalWidth === 0) setState("failed");
      return;
    }
    // A lazy picture is not asked for until it is near the screen, so the wait starts there.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        near.disconnect();
        timer = setTimeout(() => {
          if (!picture.complete) setState((now) => (now === "expected" ? "slow" : now));
        }, SLOW_AFTER_MS);
      },
      { rootMargin: "300px" },
    );
    near.observe(picture);
    return () => {
      near.disconnect();
      clearTimeout(timer);
    };
  }, []);

  return (
    <>
      {state !== "failed" && (
        // biome-ignore lint/performance/noImgElement: provider CDNs already serve sized images, so Next's optimizer would only add cost.
        <img
          ref={image}
          src={src}
          alt=""
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          onLoad={() => setState("expected")}
          onError={() => setState("failed")}
        />
      )}
      {state !== "expected" &&
        (title ? (
          <span className="art__title art__lost">{title}</span>
        ) : (
          <span className="art__lost" hidden />
        ))}
    </>
  );
}
