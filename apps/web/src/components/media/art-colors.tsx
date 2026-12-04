"use client";

import { dominantColor, SAMPLE } from "@yousiverse/integrations/artwork/color";
import { useEffect } from "react";
import { glowStyle } from "@/lib/titles";

type Color = { hue: number; saturation: number };

/** Colors measured in this tab, by image address, so a title shown twice is read once. */
const measured = new Map<string, Promise<Color | null>>();

function read(image: HTMLImageElement): Color | null {
  const canvas = document.createElement("canvas");
  canvas.width = SAMPLE;
  canvas.height = SAMPLE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0, SAMPLE, SAMPLE);
  const rgba = context.getImageData(0, 0, SAMPLE, SAMPLE).data;
  const rgb = new Uint8Array((rgba.length / 4) * 3);
  for (let pixel = 0; pixel < rgba.length / 4; pixel++) {
    rgb.set(rgba.subarray(pixel * 4, pixel * 4 + 3), pixel * 3);
  }
  return dominantColor(rgb);
}

/**
 * Loads its own copy of the image to read, at an address of its own: the one on the page may
 * be cached from a load that was not allowed to be read, and must never fail because of this.
 */
function colorOf(source: string): Promise<Color | null> {
  const known = measured.get(source);
  if (known) return known;
  const color = new Promise<Color | null>((resolve) => {
    const probe = new Image();
    probe.crossOrigin = "anonymous";
    probe.onload = () => {
      try {
        resolve(read(probe));
      } catch (error) {
        console.warn("Could not read an artwork's color; its glow stays grey.", error);
        resolve(null);
      }
    };
    probe.onerror = () => {
      console.warn("Could not load an artwork to read its color; its glow stays grey.");
      resolve(null);
    };
    probe.src = `${source}${source.includes("?") ? "&" : "?"}color`;
  });
  measured.set(source, color);
  return color;
}

/** The sources already given a rule, and the sheet the rules go in. */
const painted = new Set<string>();
let sheet: CSSStyleSheet | null = null;

/**
 * Colors every artwork showing this image through a rule of its own, so the elements React
 * rendered are never changed under it.
 */
async function measure(source: string) {
  if (painted.has(source)) return;
  painted.add(source);
  const color = await colorOf(source);
  if (!color || !sheet) return;
  const glow = glowStyle({ artHue: color.hue, artSaturation: color.saturation }) as Record<
    string,
    number
  >;
  sheet.insertRule(
    `.art[data-measure="${CSS.escape(source)}"] { --h: ${glow["--h"]}; --s: ${glow["--s"]}; }`,
  );
}

/**
 * Gives artwork whose color was never stored (suggestions, search results, titles nobody has
 * opened) the glow of its own image, as stored artwork has, measured as it comes near the
 * screen. Rendered once, by the app shell.
 */
export function ArtColors() {
  useEffect(() => {
    if (!sheet) {
      sheet = new CSSStyleSheet();
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    }
    const seen = new WeakSet<Element>();
    const near = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          near.unobserve(entry.target);
          const source = (entry.target as HTMLElement).dataset.measure;
          if (source) void measure(source);
        }
      },
      { rootMargin: "300px" },
    );
    const watchNew = () => {
      for (const art of document.querySelectorAll(".art[data-measure]")) {
        if (seen.has(art)) continue;
        seen.add(art);
        near.observe(art);
      }
    };
    watchNew();
    let queued = false;
    const added = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        watchNew();
      });
    });
    added.observe(document.body, { childList: true, subtree: true });
    return () => {
      added.disconnect();
      near.disconnect();
    };
  }, []);
  return null;
}
