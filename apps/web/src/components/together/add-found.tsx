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
import { useRouter } from "next/navigation";
import { AddBySearch, type FoundTitle } from "@/components/find/add-by-search";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import type { MediaType } from "@/lib/media";
import { useTRPC } from "@/trpc/client";

type SearchProps = {
  heading: string;
  small?: boolean;
  types: MediaType[];
  added: string[];
  onAdd: (title: FoundTitle) => Promise<void>;
};

function SearchToAdd({ heading, small, types, added, onAdd }: SearchProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className={small ? "btn btn--sm btn--primary" : "btn btn--primary"}>
          <Icon name="plus" size={small ? "sm" : undefined} />
          {heading}
        </button>
      </DialogTrigger>
      <DialogContent className="dialog--form">
        <DialogTitle>{heading}</DialogTitle>
        <AddBySearch
          types={types}
          label="Search for a title"
          placeholder="Search titles"
          added={added}
          onAdd={onAdd}
        />
        <DialogFooter>
          <DialogClose asChild>
            <button type="button" className="btn btn--primary">
              Done
            </button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type ListProps = { listId: string } & Pick<SearchProps, "types" | "added">;

export function AddListTitles({ listId, types, added }: ListProps) {
  const trpc = useTRPC();
  const router = useRouter();
  const addFound = useMutation(trpc.lists.addFound.mutationOptions());

  async function add({ type, providerId, title }: FoundTitle) {
    await addFound.mutateAsync({ listId, type, providerId });
    toast(
      <>
        <cite>{title}</cite>: added to the list
      </>,
    );
    router.refresh();
  }

  return <SearchToAdd heading="Add titles" types={types} added={added} onAdd={add} />;
}

type ClubProps = { clubId: string } & Pick<SearchProps, "types" | "added">;

export function AddClubPick({ clubId, types, added }: ClubProps) {
  const trpc = useTRPC();
  const router = useRouter();
  const addFoundPick = useMutation(trpc.clubs.addFoundPick.mutationOptions());

  async function add({ type, providerId, title }: FoundTitle) {
    await addFoundPick.mutateAsync({ id: clubId, type, providerId });
    toast(
      <>
        <cite>{title}</cite>: picked for the club
      </>,
    );
    router.refresh();
  }

  return <SearchToAdd heading="Add a pick" small types={types} added={added} onAdd={add} />;
}
