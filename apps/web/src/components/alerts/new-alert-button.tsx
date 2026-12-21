"use client";

import { openPalette } from "@/components/shell/command-palette";
import { Icon } from "@/components/ui/icon";

export function NewAlertButton() {
  return (
    <button type="button" className="btn btn--primary btn--sm" onClick={openPalette}>
      <Icon name="plus" size="sm" />
      New alert
    </button>
  );
}
