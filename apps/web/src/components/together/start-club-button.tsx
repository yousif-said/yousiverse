"use client";

import { useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@yousiverse/ui/components/dialog";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { clubPath } from "@/lib/clubs";
import { useTRPC } from "@/trpc/client";
import { type ClubDetails, ClubForm } from "./club-form";

export function StartClubButton() {
  const trpc = useTRPC();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const create = useMutation(trpc.clubs.create.mutationOptions());

  async function start(details: ClubDetails) {
    const { id } = await create.mutateAsync(details);
    setOpen(false);
    toast("Club started");
    router.push(clubPath(id));
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="btn btn--primary">
          <Icon name="plus" />
          Start a club
        </button>
      </DialogTrigger>
      <DialogContent className="dialog--form">
        <DialogTitle>Start a club</DialogTitle>
        <ClubForm submitLabel="Start club" save={start} />
      </DialogContent>
    </Dialog>
  );
}
