"use client";

import { useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@yousiverse/ui/components/dialog";
import { Input } from "@yousiverse/ui/components/input";
import { Textarea } from "@yousiverse/ui/components/textarea";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

type Props =
  /** A discussion's title and opening post. */
  | { kind: "discussion"; id: string; title: string; body: string }
  | { kind: "reply"; id: string; body: string };

/** Lets the member who wrote a post change its words. */
export function EditPostButton(props: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const editDiscussion = useMutation(trpc.discussions.edit.mutationOptions());
  const editReply = useMutation(trpc.discussions.editReply.mutationOptions());

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = String(form.get("body"));
    setFailed(false);
    try {
      if (props.kind === "discussion") {
        await editDiscussion.mutateAsync({ id: props.id, title: String(form.get("title")), body });
      } else {
        await editReply.mutateAsync({ id: props.id, body });
      }
    } catch {
      setFailed(true);
      return;
    }
    setOpen(false);
    toast("Post saved");
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="btn btn--sm btn--soft"
          aria-label={props.kind === "discussion" ? "Edit this discussion" : "Edit your reply"}
        >
          Edit
        </button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="contents">
          <DialogTitle>
            {props.kind === "discussion" ? "Edit discussion" : "Edit reply"}
          </DialogTitle>
          {props.kind === "discussion" && (
            <div className="field">
              <label htmlFor={`${id}-title`}>Title</label>
              <Input
                id={`${id}-title`}
                name="title"
                required
                maxLength={120}
                autoComplete="off"
                defaultValue={props.title}
              />
            </div>
          )}
          <div className="field">
            <label htmlFor={`${id}-body`}>
              {props.kind === "discussion" ? "Opening post" : "Your reply"}
            </label>
            <Textarea
              id={`${id}-body`}
              name="body"
              required
              maxLength={5000}
              defaultValue={props.body}
            />
          </div>
          {failed && (
            <p className="error" role="alert">
              Your changes were not saved. Check your connection and try again.
            </p>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <button type="button" className="btn btn--ghost">
                Cancel
              </button>
            </DialogClose>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={editDiscussion.isPending || editReply.isPending}
            >
              Save
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
