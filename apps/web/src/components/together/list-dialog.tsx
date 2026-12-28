"use client";

import { useMutation } from "@tanstack/react-query";
import type { RouterOutputs } from "@yousiverse/api";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@yousiverse/ui/components/dialog";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { confirmAction } from "@/components/ui/confirm";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { useTRPC } from "@/trpc/client";
import { useListFields } from "./list-fields";
import { problemFrom } from "./problem";

type List = Pick<
  RouterOutputs["lists"]["get"],
  "id" | "name" | "description" | "visibility" | "mediaTypes"
>;

type FormProps = {
  list?: List;
  onSaved: () => void;
};

function ListForm({ list, onSaved }: FormProps) {
  const trpc = useTRPC();
  const router = useRouter();
  const { fields, read } = useListFields(list);
  const [problem, setProblem] = useState<string>();
  const create = useMutation(trpc.lists.create.mutationOptions());
  const update = useMutation(trpc.lists.update.mutationOptions());
  const remove = useMutation(trpc.lists.remove.mutationOptions());

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const details = read(event.currentTarget);
    setProblem(undefined);
    try {
      if (list) {
        await update.mutateAsync({ id: list.id, ...details });
        toast("List saved");
        router.refresh();
      } else {
        const created = await create.mutateAsync(details);
        toast("List created");
        router.push(`/lists/${created.id}`);
      }
      onSaved();
    } catch (error) {
      setProblem(problemFrom(error, "Couldn't save the list. Try again."));
    }
  }

  async function deleteList(listId: string, name: string) {
    const sure = await confirmAction({
      title: `Delete “${name}”?`,
      body: "This can't be undone.",
      confirm: "Delete list",
    });
    if (!sure) return;
    setProblem(undefined);
    try {
      await remove.mutateAsync({ id: listId });
      toast("List deleted");
      router.push("/lists");
      router.refresh();
    } catch {
      setProblem("Couldn't delete the list. Try again.");
    }
  }

  return (
    <form onSubmit={submit} className="contents">
      <DialogTitle>{list ? "Edit list" : "New list"}</DialogTitle>
      {fields}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      <DialogFooter>
        {list && (
          <button
            type="button"
            className="btn btn--soft btn--danger mr-auto"
            aria-label="Delete list"
            onClick={() => deleteList(list.id, list.name)}
          >
            Delete
          </button>
        )}
        <DialogClose asChild>
          <button type="button" className="btn btn--ghost">
            Cancel
          </button>
        </DialogClose>
        <button
          type="submit"
          className="btn btn--primary"
          disabled={create.isPending || update.isPending}
        >
          {list ? "Save" : "Create list"}
        </button>
      </DialogFooter>
    </form>
  );
}

export function ListDialog({ list }: { list?: List }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {list ? (
          <button type="button" className="btn btn--soft" aria-label="Edit list">
            <Icon name="pencil" />
            Edit
          </button>
        ) : (
          <button type="button" className="btn btn--primary">
            <Icon name="plus" />
            New list
          </button>
        )}
      </DialogTrigger>
      <DialogContent className="dialog--form">
        <ListForm list={list} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
