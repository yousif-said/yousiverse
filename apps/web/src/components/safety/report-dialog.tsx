"use client";

import { useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@yousiverse/ui/components/dialog";
import { Textarea } from "@yousiverse/ui/components/textarea";
import { useId, useState } from "react";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";

export type ReportAbout =
  | { subject: "person" | "picture"; username: string; name: string }
  | { subject: "review"; reviewId: string; author: string }
  | { subject: "reply"; replyId: string; author: string }
  | { subject: "club_picture"; clubId: string; name: string };

type Props = { about: ReportAbout; open: boolean; onOpenChange: (open: boolean) => void };

export function ReportDialog({ about, open, onOpenChange }: Props) {
  const trpc = useTRPC();
  const id = useId();
  const [problem, setProblem] = useState<string>();
  const report = useMutation(trpc.safety.report.mutationOptions());
  const who = "author" in about ? about.author : about.name;
  const what =
    about.subject === "review"
      ? `${who}’s review`
      : about.subject === "reply"
        ? `${who}’s reply`
        : about.subject === "picture"
          ? `${who}’s picture`
          : about.subject === "club_picture"
            ? `${who}’s banner`
            : who;
  const reported = about.subject === "club_picture" ? "The club's admin" : who;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get("reason"));
    setProblem(undefined);
    try {
      await report.mutateAsync(
        about.subject === "review"
          ? { subject: "review", reviewId: about.reviewId, reason }
          : about.subject === "reply"
            ? { subject: "reply", replyId: about.replyId, reason }
            : about.subject === "club_picture"
              ? { subject: "club_picture", clubId: about.clubId, reason }
              : { subject: about.subject, username: about.username, reason },
      );
      onOpenChange(false);
      toast("Report sent. Thank you.");
    } catch (error) {
      const tooMany = (error as { data?: { code?: string } }).data?.code === "TOO_MANY_REQUESTS";
      setProblem(
        tooMany
          ? "You have many reports waiting to be read. Wait until some have been."
          : "The report could not be sent. Try again in a moment.",
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submit} className="contents">
          <DialogTitle>Report {what}</DialogTitle>
          <DialogDescription>
            Our moderation team will review this. {reported} won't know who reported it.
          </DialogDescription>
          <div className="field">
            <label htmlFor={`${id}-reason`}>What is wrong?</label>
            <Textarea
              id={`${id}-reason`}
              name="reason"
              required
              maxLength={1000}
              style={{ minHeight: 100 }}
            />
          </div>
          {problem && (
            <p className="error" role="alert">
              {problem}
            </p>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <button type="button" className="btn btn--ghost">
                Cancel
              </button>
            </DialogClose>
            <button type="submit" className="btn btn--primary" disabled={report.isPending}>
              Send report
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
