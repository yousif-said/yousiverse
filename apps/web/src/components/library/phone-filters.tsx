"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icon";

type Props = {
  chosen: string[];
  children: React.ReactNode;
};

export function PhoneFilters({ chosen, children }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="filters" data-open={open ? "" : undefined}>
      <div className="filters__toggle">
        <button
          type="button"
          className="btn btn--soft btn--sm"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Icon name="sliders" />
          Filter
        </button>
        {!open && chosen.length > 0 && <span className="hint">{chosen.join(" · ")}</span>}
      </div>
      {children}
    </div>
  );
}
