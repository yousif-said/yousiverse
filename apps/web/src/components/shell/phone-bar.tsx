"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { openPalette } from "./command-palette";
import { Logo } from "./logo";

/** The sidebar's id, which the menu button says it controls. */
export const SIDE_ID = "side";

/**
 * The bar along the top of a phone: the menu, the way home, and search. The menu opens the
 * sidebar itself as a drawer, so a phone reaches exactly the places a wide screen does.
 */
export function PhoneBar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  // Closing without going anywhere hands focus back to the button that opened it.
  const close = () => {
    setOpen(false);
    menuButton.current?.focus();
  };

  // Going anywhere closes the drawer, including by the back button.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the address changing is the signal.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const side = document.getElementById(SIDE_ID);
    const main = document.getElementById("main");
    document.body.toggleAttribute("data-nav-open", open);
    // While the drawer is over the page, the page behind it is out of reach.
    main?.toggleAttribute("inert", open);
    if (!open || !side) return;

    side.querySelector<HTMLElement>("a, button")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      menuButton.current?.focus();
    };
    // A link to the page already showing changes no address, so the click itself closes it.
    const onClick = (event: MouseEvent) => {
      if ((event.target as HTMLElement).closest("a")) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    side.addEventListener("click", onClick);
    return () => {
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
      {/* Over everything outside the drawer, the bar along the top included: a tap there closes it. */}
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
