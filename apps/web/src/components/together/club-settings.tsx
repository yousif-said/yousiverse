"use client";

import { useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@yousiverse/ui/components/dialog";
import { Input } from "@yousiverse/ui/components/input";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { PersonRow } from "@/components/people/person-row";
import { confirmAction } from "@/components/ui/confirm";
import { Icon } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/ui/toast";
import type { Club } from "@/lib/clubs";
import { useTRPC } from "@/trpc/client";
import { type ClubDetails, ClubForm } from "./club-form";
import { ClubPicturePicker } from "./club-picture-picker";

type Part = "details" | "banner" | "members";

const PARTS: { value: Part; label: string }[] = [
  { value: "details", label: "Details" },
  { value: "banner", label: "Banner" },
  { value: "members", label: "Members" },
];

type Props = {
  club: Club;
  inviteLink: string;
};

export function ClubSettings({ club, inviteLink }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const inviteId = useId();
  const [open, setOpen] = useState(false);
  const formId = useId();
  const [part, setPart] = useState<Part>("details");
  const update = useMutation(trpc.clubs.update.mutationOptions());
  const resetInvite = useMutation(trpc.clubs.resetInvite.mutationOptions());
  const removeMember = useMutation(trpc.clubs.removeMember.mutationOptions());
  const remove = useMutation(trpc.clubs.remove.mutationOptions());
  const others = club.members.filter((member) => !member.isViewer);

  async function save(details: ClubDetails) {
    await update.mutateAsync({ id: club.id, ...details });
    setOpen(false);
    toast("Club saved");
    router.refresh();
  }

  async function attempt(change: () => Promise<void>, failure: string) {
    try {
      await change();
    } catch {
      toast(`${failure} Try again.`, { failed: true });
    }
  }

  async function newInviteLink() {
    const sure = await confirmAction({
      title: "Make a new invite link?",
      body: "The current link will stop working.",
      confirm: "Make a new link",
    });
    if (!sure) return;
    return attempt(async () => {
      await resetInvite.mutateAsync({ id: club.id });
      toast("New invite link created. The old link no longer works.");
      router.refresh();
    }, "Couldn't create a new link.");
  }

  async function takeOut(username: string) {
    if (!(await confirmAction({ title: `Remove ${username} from the club?`, confirm: "Remove" }))) {
      return;
    }
    return attempt(async () => {
      await removeMember.mutateAsync({ id: club.id, username });
      toast(`${username} is no longer a member`);
      router.refresh();
    }, "Couldn't remove that member.");
  }

  async function deleteClub() {
    const sure = await confirmAction({
      title: `Delete “${club.name}” for everyone?`,
      body: "Its picks and discussions go with it. This can't be undone.",
      confirm: "Delete club",
    });
    if (!sure) return;
    return attempt(async () => {
      await remove.mutateAsync({ id: club.id });
      toast("Club deleted");
      router.push("/clubs");
      router.refresh();
    }, "Couldn't delete the club.");
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setPart("details");
      }}
    >
      <DialogTrigger asChild>
        <button type="button" className="btn btn--soft" aria-label="Edit club">
          <Icon name="pencil" />
          Edit
        </button>
      </DialogTrigger>
      <DialogContent className="dialog--form dialog--parts">
        <DialogTitle>Edit club</DialogTitle>
        <Segmented label="Part of the club" options={PARTS} value={part} onChange={setPart} />
        <ClubForm
          club={club}
          submitLabel="Save"
          save={save}
          formId={formId}
          hidden={part !== "details"}
          onProblem={() => setPart("details")}
          onDelete={deleteClub}
        />
        {part === "banner" && (
          <ClubPicturePicker
            clubId={club.id}
            currentPicture={club.picture}
            canUpload={club.canUploadPictures}
          />
        )}
        {part === "members" && (
          <>
            <div className="field">
              <label htmlFor={inviteId}>Invite link</label>
              <Input
                id={inviteId}
                readOnly
                value={inviteLink}
                onFocus={(event) => event.currentTarget.select()}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="hint">Anyone with this link can join</span>
                <button type="button" className="link text-xs" onClick={newInviteLink}>
                  Make a new invite link
                </button>
              </div>
            </div>
            <div className="field">
              <span>Members</span>
              {others.length === 0 ? (
                <p className="hint">Only you so far</p>
              ) : (
                <ul>
                  {others.map((member) => (
                    <PersonRow key={member.username} person={member}>
                      <button
                        type="button"
                        className="iconbtn iconbtn--sm"
                        onClick={() => takeOut(member.username)}
                        aria-label={`Remove ${member.username}`}
                      >
                        <Icon name="x" size="sm" />
                      </button>
                    </PersonRow>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
        {part !== "details" && (
          <DialogFooter>
            <button
              type="submit"
              form={formId}
              className="btn btn--primary"
              disabled={update.isPending}
            >
              Done
            </button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
