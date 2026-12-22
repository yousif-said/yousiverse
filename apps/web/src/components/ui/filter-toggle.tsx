import { cn } from "cn";
import Link from "next/link";
import { Icon } from "./icon";

type Props = {
  href: string;
  active: boolean;
  label: string;
  className?: string;
};

export function FilterToggle({ href, active, label, className }: Props) {
  return (
    <Link
      href={href}
      className={cn("checkopt", className)}
      aria-current={active ? "true" : undefined}
      aria-pressed={active}
      scroll={false}
    >
      <span className="checkopt__box">{active && <Icon name="check" size="sm" />}</span>
      {label}
    </Link>
  );
}
