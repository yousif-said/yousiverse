import Link from "next/link";
import { MEDIA, type MediaType } from "@/lib/media";
import { toggledType } from "@/lib/type-filter";
import { Icon } from "./icon";

type Props = {
  offered: MediaType[];
  chosen: MediaType[];
  hrefFor: (types: MediaType[]) => string;
  label: string;
};

export function TypeFilter({ offered, chosen, hrefFor, label }: Props) {
  if (offered.length < 2) return null;
  return (
    <nav className="choose choose--media" aria-label={label}>
      <Link
        className="choose__one choose__one--type"
        href={hrefFor([])}
        aria-current={chosen.length === 0 ? "true" : undefined}
        scroll={false}
      >
        Everything
      </Link>
      {offered.map((type) => (
        <Link
          key={type}
          className="choose__one choose__one--type"
          href={hrefFor(toggledType(chosen, type))}
          aria-current={chosen.includes(type) ? "true" : undefined}
          scroll={false}
        >
          <Icon name={MEDIA[type].icon} size="sm" className={`c-${type}`} />
          {MEDIA[type].label}
          {chosen.includes(type) && <Icon name="check" size="sm" />}
        </Link>
      ))}
    </nav>
  );
}
