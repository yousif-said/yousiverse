"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { openPalette } from "./command-palette";
import { Logo } from "./logo";

export const SIDE_ID = "side";

export function PhoneBar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  const close = () => {
    setOpen(false);
    menuButton.current?.focus();
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: the address changing is the signal.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const side = document.getElementById(SIDE_ID);
    const main = document.getElementById("main");
    document.body.toggleAttribute("data-nav-open", open);
    main?.toggleAttribute("inert", open);
    if (!open || !side) return;

    side.querySelector<HTMLElement>("a, button")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      menuButton.current?.focus();
    };
    const onClick = (event: MouseEvent) => {
      if ((event.target as HTMLElement).closest("a")) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    side.addEventListener("click", onClick);
    return () => {
      document.body.removeAttribute("data-nav-open");
      main?.removeAttribute("inert");
      document.removeEventListener("keydown", onKey);
      side.removeEventListener("click", onClick);
    };
  }, [open]);

  return (
    <>
      <header className="topbar">
        <button
          ref={menuButton}
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls={SIDE_ID}
          onClick={() => setOpen(!open)}
        >
          <Icon name={open ? "x" : "menu"} size="lg" />
        </button>
        <Link className="brand" href="/" aria-label="Yousiverse, home">
          <Logo />
          <span>Yousiverse</span>
        </Link>
        <button type="button" aria-label="Search" onClick={openPalette}>
          <Icon name="search" size="lg" />
        </button>
      </header>
      {open && (
        <button
          type="button"
          className="scrim"
          aria-label="Close menu"
          tabIndex={-1}
          onClick={close}
        />
      )}
    </>
  );
}
