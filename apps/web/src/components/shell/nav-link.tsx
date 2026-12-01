"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useState } from "react";
import { Icon } from "@/components/ui/icon";

type Props = {
  href: string;
  /** Current only on exactly this address. Otherwise pages beneath it count too. */
  exact?: boolean;
  children: React.ReactNode;
};

/** A link in the sidebar or the mobile bar that knows when you are in its part of the app. */
export function NavLink({ href, exact = false, children }: Props) {
  const pathname = usePathname();
  const isCurrent = pathname === href || (!exact && pathname.startsWith(`${href}/`));

  return (
    <Link href={href} aria-current={isCurrent ? "page" : undefined}>
      {children}
    </Link>
  );
}

type BranchProps = {
  href: string;
  /** The link's icon and words. */
  link: React.ReactNode;
  /** What the toggle shows and hides, as its name: "Your clubs". */
  what: string;
  /** The links beneath, shown once the toggle opens them. */
  children: React.ReactNode;
};

/**
 * A sidebar link with a toggle beside it that opens the person's own places under it, closed to
 * begin with. The sidebar outlives each page, so it stays as it was left from one page to the
 * next. The link stays lit while a page beneath it is open.
 */
export function NavBranch({ href, link, what, children }: BranchProps) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <>
      <div className="nav__branch">
        <NavLink href={href}>{link}</NavLink>
        <button
          type="button"
          className="nav__toggle"
          aria-label={what}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          <Icon name="chev-d" size="sm" />
        </button>
      </div>
      <div className="nav nav--sub" id={id} hidden={!open}>
        {children}
      </div>
    </>
  );
}
