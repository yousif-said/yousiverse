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
      className={cn("choose__one choose__one--type", active && "choose__one--on", className)}
      aria-current={active ? "true" : undefined}
      aria-pressed={active}
      scroll={false}
    >
      {active && <Icon name="check" size="sm" />}
      {label}
    </Link>
  );
}
