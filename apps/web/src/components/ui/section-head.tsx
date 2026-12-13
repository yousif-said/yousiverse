import Link from "next/link";
import { Icon } from "./icon";

type Props = {
  title: React.ReactNode;

  id?: string;

  sub?: React.ReactNode;

  more?: { href: string; label: React.ReactNode };

  action?: React.ReactNode;

  eyebrow?: React.ReactNode;

  art?: React.ReactNode;
};

export function SectionHead({ title, id, sub, more, action, eyebrow, art }: Props) {
  const heading = (
    <div>
      {eyebrow}
      <h2 className="d3" id={id}>
        {title}
      </h2>
      {sub && <p className="sh__sub">{sub}</p>}
    </div>
  );
  return (
    <div className="sh">
      {art ? (
        <div className="sh__lead">
          {art}
          {heading}
        </div>
      ) : (
        heading
      )}
      {more && (
        <Link className="sh__more" href={more.href}>
          {more.label}
          <Icon name="arrow-r" size="sm" />
        </Link>
      )}
      {action}
    </div>
  );
}
