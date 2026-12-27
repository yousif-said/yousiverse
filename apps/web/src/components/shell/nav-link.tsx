"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId } from "react";
import { useFolded } from "@/components/ui/folded";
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
  const { folded, toggle } = useFolded(`side:${href}`, { startsFolded: true });
  const id = useId();

  return (
    <>
      <div className="nav__branch">
        <NavLink href={href}>{link}</NavLink>
        <button
          type="button"
          className="nav__toggle"
          aria-label={what}
          aria-expanded={!folded}
          aria-controls={id}
          onClick={toggle}
        >
          <Icon name="chev-d" size="sm" />
        </button>
      </div>
      <div className="nav nav--sub" id={id} hidden={folded}>
        {children}
      </div>
    </>
  );
}
