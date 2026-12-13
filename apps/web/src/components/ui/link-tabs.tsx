import { cn } from "cn";
import Link from "next/link";
import { Icon, type IconName } from "./icon";

export type LinkChoice = {
  href: string;
  label: React.ReactNode;
  current: boolean;

  count?: number;
  icon?: IconName;

  iconClassName?: string;
};

type Props = {
  label: string;
  choices: LinkChoice[];
  className?: string;
};

function Choices({ choices, scroll }: { choices: LinkChoice[]; scroll?: boolean }) {
  return choices.map(({ href, label, current, count, icon, iconClassName }) => (
    <Link key={href} href={href} aria-current={current ? "true" : undefined} scroll={scroll}>
      {icon && <Icon name={icon} size="sm" className={iconClassName} />}
      {label}
      {count !== undefined && (
        <>
          <span className="sr-only">, </span>
          <span className="n">{count.toLocaleString("en-US")}</span>
        </>
      )}
    </Link>
  ));
}

export function LinkTabs({ label, choices, className }: Props) {
  return (
    <nav aria-label={label} className={cn("tabs", className)}>
      <Choices choices={choices} scroll={false} />
    </nav>
  );
}

export function LinkSegmented({ label, choices, className, small }: Props & { small?: boolean }) {
  return (
    <nav aria-label={label} className={cn("seg", small && "seg--sm", className)}>
      <Choices choices={choices} scroll={false} />
    </nav>
  );
}
