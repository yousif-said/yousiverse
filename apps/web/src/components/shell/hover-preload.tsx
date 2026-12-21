"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

type NetworkInformation = {
  saveData?: boolean;
  effectiveType?: string;
};

const HOVER_DELAY_MS = 80;
const ROUTE_TTL_MS = 30_000;
const MAX_CACHE = 200;
const IGNORED_TARGET = 'button, [role="menuitem"], [role="menuitemradio"], input, select, textarea';
const SKIP_PREFIXES = ["/api/", "/sign-in", "/settings/export"];

function shouldPreload(): boolean {
  const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
  if (!connection) return true;
  if (connection.saveData) return false;
  return connection.effectiveType !== "2g" && connection.effectiveType !== "slow-2g";
}

function resolveAnchor(target: EventTarget | null): HTMLAnchorElement | null {
  if (!(target instanceof Element)) return null;
  if (target.closest(IGNORED_TARGET)) return null;
  const anchor = target.closest("a[href]");
  if (!(anchor instanceof HTMLAnchorElement)) return null;
  if (anchor.target && anchor.target !== "_self") return null;
  if (anchor.hasAttribute("download")) return null;
  return anchor;
}

function internalPathOf(anchor: HTMLAnchorElement): string | null {
  let url: URL;
  try {
    url = new URL(anchor.href, window.location.href);
  } catch {
    return null;
  }
  if (url.origin !== window.location.origin) return null;
  const path = `${url.pathname}${url.search}`;
  const current = `${window.location.pathname}${window.location.search}`;
  if (path === current) return null;
  if (SKIP_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return null;
  return path;
}

function remember<T>(cache: Set<T>, key: T) {
  if (cache.size >= MAX_CACHE) {
    const oldest = cache.values().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.add(key);
}

export function HoverPreload() {
  const router = useRouter();

  useEffect(() => {
    const routes = new Map<string, number>();
    const images = new Set<string>();
    let timer: ReturnType<typeof setTimeout> | null = null;
    let pendingAnchor: HTMLAnchorElement | null = null;

    function clearTimer() {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      pendingAnchor = null;
    }

    function preloadImage(src: string | undefined) {
      if (!src || images.has(src)) return;
      remember(images, src);
      const img = new Image();
      img.decoding = "async";
      img.src = src;
    }

    function preloadAnchor(anchor: HTMLAnchorElement) {
      if (!shouldPreload()) return;
      const path = internalPathOf(anchor);
      if (path) {
        const now = Date.now();
        const prev = routes.get(path);
        if (prev === undefined || now - prev > ROUTE_TTL_MS) {
          if (routes.size >= MAX_CACHE) {
            const oldest = routes.keys().next().value;
            if (oldest !== undefined) routes.delete(oldest);
          }
          routes.set(path, now);
          router.prefetch(path, { kind: "full" });
        }
      }
      const holder =
        anchor.querySelector<HTMLElement>("[data-preload-img]") ??
        anchor
          .closest(".card, .row, .rank, .came, .stop")
          ?.querySelector<HTMLElement>("[data-preload-img]") ??
        (anchor.hasAttribute("data-preload-img") ? anchor : null);
      if (holder) {
        preloadImage(holder.dataset.preloadImg);
        preloadImage(holder.dataset.preloadPoster);
      }
    }

    function onIntentStart(event: Event) {
      const anchor = resolveAnchor(event.target);
      if (!anchor) return;
      if (pendingAnchor === anchor) return;
      clearTimer();
      pendingAnchor = anchor;
      timer = setTimeout(() => {
        timer = null;
        pendingAnchor = null;
        preloadAnchor(anchor);
      }, HOVER_DELAY_MS);
    }

    function onIntentEnd(event: FocusEvent | PointerEvent) {
      if (!pendingAnchor) return;
      const next = event.relatedTarget;
      if (next instanceof Node && pendingAnchor.contains(next)) return;
      clearTimer();
    }

    function onPointerDown(event: PointerEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const anchor = resolveAnchor(event.target);
      if (!anchor) return;
      clearTimer();
      preloadAnchor(anchor);
    }

    document.addEventListener("pointerover", onIntentStart, { passive: true });
    document.addEventListener("pointerout", onIntentEnd, { passive: true });
    document.addEventListener("focusin", onIntentStart, { passive: true });
    document.addEventListener("focusout", onIntentEnd, { passive: true });
    document.addEventListener("pointerdown", onPointerDown, { passive: true });

    return () => {
      clearTimer();
      document.removeEventListener("pointerover", onIntentStart);
      document.removeEventListener("pointerout", onIntentEnd);
      document.removeEventListener("focusin", onIntentStart);
      document.removeEventListener("focusout", onIntentEnd);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [router]);

  return null;
}
