"use client";

import { useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@yousiverse/ui/components/dialog";
import { Input } from "@yousiverse/ui/components/input";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { useTRPC } from "@/trpc/client";

const CONFIRM_WORD = "delete";

/** Deletes the account, after the person types a word to show they mean it. */
export function DeleteAccount() {
  const trpc = useTRPC();
  const [typed, setTyped] = useState("");
  const remove = useMutation(
    trpc.profiles.deleteAccount.mutationOptions({
      // Signing out clears the copy of the session kept in a cookie, which would otherwise
      // outlive the account for a few minutes. Then a full page load: nothing the browser
      // still holds belongs to anyone now.
      onSuccess: async () => {
        await authClient.signOut();
        window.location.assign("/");
      },
    }),
  );
  const confirmed = typed.trim().toLowerCase() === CONFIRM_WORD;

  return (
    <Dialog onOpenChange={() => setTyped("")}>
      <DialogTrigger asChild>
        <button type="button" className="btn btn--soft btn--danger">
          Delete account
        </button>
      </DialogTrigger>
      <DialogContent>
        <form
          className="contents"
          onSubmit={(event) => {
            event.preventDefault();
            if (confirmed) remove.mutate();
          }}
        >
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription>
            This deletes your library, ratings, reviews, lists, alerts, and who you follow, for
            good. It cannot be undone. A club you run passes to its longest-standing member.
          </DialogDescription>
          <div className="field">
            <label htmlFor="confirm-delete">Type “{CONFIRM_WORD}” to confirm</label>
            <Input
              id="confirm-delete"
              autoComplete="off"
              autoCapitalize="none"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
            />
          </div>
          {remove.isError && (
            <p className="error" role="alert">
              Your account could not be deleted, and nothing was changed. Try again in a moment.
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
              disabled={!confirmed || remove.isPending}
            >
              {remove.isPending ? "Deleting…" : "Delete my account"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
