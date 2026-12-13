"use client";

import { toast } from "@/components/ui/toast";

type Props = {
  path: string;
  children: React.ReactNode;
};

export function CopyLinkButton({ path, children }: Props) {
  async function copy() {
    const link = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(link);
      toast("Link copied");
    } catch {
      toast(`Copy this link: ${link}`);
    }
  }

  return (
    <button type="button" className="btn btn--soft" onClick={copy}>
      {children}
    </button>
  );
}
