import Link from "next/link";
import { MEDIA, type MediaType } from "@/lib/media";
import { toggledType } from "@/lib/type-filter";
import { Icon } from "./icon";

type Props = {
  /** The types there is anything of; only these are offered. */
  offered: MediaType[];
  chosen: MediaType[];
  /** The address with these types chosen. */
  hrefFor: (types: MediaType[]) => string;
  label: string;
};

/**
 * Narrows a page to some media types, any number of them at once. Nothing chosen shows every
 * type. Each choice is a link, so every view has its own address.
 */
export function TypeFilter({ offered, chosen, hrefFor, label }: Props) {
  if (offered.length < 2) return null;
  return (
    <nav className="choose" aria-label={label}>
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
