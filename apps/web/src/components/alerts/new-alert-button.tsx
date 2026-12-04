"use client";

import { openPalette } from "@/components/shell/command-palette";
import { Icon } from "@/components/ui/icon";

/** An alert is set from a title's page, so a new one starts with finding the title. */
export function NewAlertButton() {
  return (
    <button type="button" className="btn btn--primary btn--sm" onClick={openPalette}>
      <Icon name="plus" size="sm" />
      New alert
    </button>
  );
}
