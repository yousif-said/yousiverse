"use client";

import { useState } from "react";
import { type ReportAbout, ReportDialog, reportedThing } from "./report-dialog";

type Props = { about: ReportAbout; label?: string };

export function ReportButton({ about, label = "Report" }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="link hint" onClick={() => setOpen(true)}>
        {label}
        <span className="sr-only">: {reportedThing(about)}</span>
      </button>
      <ReportDialog about={about} open={open} onOpenChange={setOpen} />
    </>
  );
}
