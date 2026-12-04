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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@yousiverse/ui/components/dropdown-menu";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";
import { ReportDialog } from "./report-dialog";

type Props = {
  username: string;
  name: string;
  /** Whether they show a picture of their own choosing, which can then be reported by itself. */
  hasPicture: boolean;
};

/**
 * What else a person can do about someone else, on their profile: block them, or report them
 * or their picture.
 */
export function PersonMenu({ username, name, hasPicture }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const [asking, setAsking] = useState<"block" | "report" | "picture" | null>(null);
  const [failed, setFailed] = useState(false);
  const block = useMutation(trpc.safety.block.mutationOptions());

  async function confirmBlock() {
    setFailed(false);
    try {
      await block.mutateAsync({ username });
    } catch {
      setFailed(true);
      return;
    }
    toast(`Blocked ${name}`);
    // Their profile no longer exists for the person who blocked them.
    router.push("/people");
    router.refresh();
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="btn btn--soft" aria-label={`More about ${name}`}>
          <Icon name="more" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setAsking("block")}>
            <Icon name="lock" />
            Block
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setAsking("report")}>
            <Icon name="shield" />
            Report
          </DropdownMenuItem>
          {hasPicture && (
            <DropdownMenuItem onSelect={() => setAsking("picture")}>
              <Icon name="shield" />
              Report picture
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={asking === "block"} onOpenChange={(open) => setAsking(open ? "block" : null)}>
        <DialogContent>
          <DialogTitle>Block {name}?</DialogTitle>
          <DialogDescription>
            You will stop following each other, and neither of you will see the other’s profile,
            reviews, lists, or activity. {name} is not told. You can unblock them in Settings, under
            Blocked.
          </DialogDescription>
          {failed && (
            <p className="error" role="alert">
              {name} could not be blocked. Try again in a moment.
            </p>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <button type="button" className="btn btn--ghost">
                Cancel
              </button>
            </DialogClose>
            <button
              type="button"
              className="btn btn--primary"
              disabled={block.isPending}
              onClick={confirmBlock}
            >
              Block
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ReportDialog
        about={{ subject: "person", username, name }}
        open={asking === "report"}
        onOpenChange={(open) => setAsking(open ? "report" : null)}
      />
      <ReportDialog
        about={{ subject: "picture", username, name }}
        open={asking === "picture"}
        onOpenChange={(open) => setAsking(open ? "picture" : null)}
      />
    </>
  );
}
