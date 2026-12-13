"use client";

import { Icon } from "@/components/ui/icon";
import { openPalette } from "./command-palette";

export function SearchTrigger() {
  return (
    <button
      type="button"
      className="side__search"
      aria-label="Search"
      aria-keyshortcuts="Meta+K Control+K"
      onClick={openPalette}
    >
      <Icon name="search" />
      <span>Search</span>
      <span className="kbd">⌘K</span>
    </button>
  );
}
