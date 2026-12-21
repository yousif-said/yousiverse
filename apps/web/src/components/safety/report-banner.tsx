"use client";

import { useState } from "react";
import { ReportDialog } from "./report-dialog";

export function ReportBanner({ clubId, name }: { clubId: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="link hint" onClick={() => setOpen(true)}>
        Report banner
      </button>
      <ReportDialog
        about={{ subject: "club_picture", clubId, name }}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
