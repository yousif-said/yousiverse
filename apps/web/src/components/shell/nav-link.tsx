"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useState } from "react";
import { Icon } from "@/components/ui/icon";

type Props = {
  href: string;

  exact?: boolean;
  children: React.ReactNode;
};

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

  link: React.ReactNode;

  what: string;

  children: React.ReactNode;
};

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
