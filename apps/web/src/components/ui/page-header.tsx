import { cn } from "cn";
import Link from "next/link";
import { Icon } from "./icon";

type Props = {
  title: React.ReactNode;

  eyebrow?: React.ReactNode;

  lede?: React.ReactNode;

  actions?: React.ReactNode;

  size?: "page" | "item";
  className?: string;

  children?: React.ReactNode;
};

export function PageHeader({
  title,
  eyebrow,
  lede,
  actions,
  size = "page",
  className,
  children,
}: Props) {
  return (
    <header className={cn("ph", className)}>
      <div className="ph__text">
        {eyebrow}
        <h1 className={size === "page" ? "d2" : "d1"}>{title}</h1>
        {lede && <p className="lede">{lede}</p>}
        {children}
      </div>
      {actions && <div className="ph__actions">{actions}</div>}
    </header>
  );
}

export function Crumb({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link className="crumb" href={href}>
      <Icon name="arrow-l" size="sm" />
      {children}
    </Link>
  );
}
