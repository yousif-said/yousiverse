"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  src: string;
  priority: boolean;

  title: string | null;
};

const SLOW_AFTER_MS = 3000;

export function ArtImage({ src, priority, title }: Props) {
  const image = useRef<HTMLImageElement>(null);
  const [state, setState] = useState<"expected" | "slow" | "failed">("expected");

  useEffect(() => {
    const picture = image.current;
    if (!picture || picture.complete) {
      if (picture?.naturalWidth === 0) setState("failed");
      return;
    }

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
