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
  | { subject: "club" | "club_picture"; clubId: string; name: string }
  | { subject: "discussion"; threadId: string; name: string }
  | { subject: "post"; postId: string; author: string }
  | { subject: "list"; listId: string; name: string }
  | { subject: "note"; recommendationId: string; author: string };

type Props = { about: ReportAbout; open: boolean; onOpenChange: (open: boolean) => void };

export function reportedThing(about: ReportAbout): string {
  switch (about.subject) {
    case "review":
      return `${about.author}’s review`;
    case "reply":
      return `${about.author}’s reply`;
    case "post":
      return `${about.author}’s post`;
    case "note":
      return `${about.author}’s note`;
    case "picture":
      return `${about.name}’s picture`;
    case "club_picture":
      return `${about.name}’s banner`;
    case "discussion":
    case "list":
      return `“${about.name}”`;
    default:
      return about.name;
  }
}

function whoIsReported(about: ReportAbout): string {
  switch (about.subject) {
    case "club":
    case "club_picture":
      return "The club's admin";
    case "discussion":
    case "list":
      return "Whoever made it";
    default:
      return "author" in about ? about.author : about.name;
  }
}

export function ReportDialog({ about, open, onOpenChange }: Props) {
  const trpc = useTRPC();
  const id = useId();
  const [problem, setProblem] = useState<string>();
  const report = useMutation(trpc.safety.report.mutationOptions());

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get("reason"));
    setProblem(undefined);
    try {
      await report.mutateAsync({ ...about, reason });
      onOpenChange(false);
      toast("Report sent. Thank you.");
    } catch (error) {
      const tooMany = (error as { data?: { code?: string } }).data?.code === "TOO_MANY_REQUESTS";
      setProblem(
        tooMany
          ? "You have too many open reports. Try again once some are reviewed."
          : "Couldn't send the report. Try again.",
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="dialog--form">
        <form onSubmit={submit} className="contents">
          <DialogTitle>Report {reportedThing(about)}</DialogTitle>
          <DialogDescription>
            Our moderation team will review this. {whoIsReported(about)} won't know who reported it.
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
