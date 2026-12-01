"use client";

import { useState } from "react";
import { ReportDialog } from "./report-dialog";

/** The quiet way to report someone else's review, at the end of it. */
export function ReportReview({ reviewId, author }: { reviewId: string; author: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="link hint" onClick={() => setOpen(true)}>
        Report
        <span className="sr-only"> {author}’s review</span>
      </button>
      <ReportDialog
        about={{ subject: "review", reviewId, author }}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
