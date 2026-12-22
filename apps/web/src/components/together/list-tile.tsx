import type { RouterOutputs } from "@yousiverse/api";
import { cn } from "cn";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Thumb } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { VisibilityChip } from "@/components/ui/visibility-chip";
import { pluralize } from "@/lib/format";
import { toneStyle } from "@/lib/titles";

type Props = {
  list: RouterOutputs["lists"]["mine"][number] & {
    owner?: string;
  };
  lead?: boolean;
};

const PLAIN = { "--tone-s": 0 } as CSSProperties;

export function ListTile({ list, lead = false }: Props) {
  const first = list.artwork[0];
  return (
    <Link
      className={cn("tile tile--list toned", lead && "tile--lead")}
      href={`/lists/${list.id}`}
      style={first?.artHue == null ? PLAIN : toneStyle(first)}
    >
      <div className="tile__body">
        <div className="tile__art">
          {list.artwork.map((title) => (
            <Thumb key={title.mediaId} title={title} link={false} />
          ))}
          {list.artwork.length === 0 && <span className="tile__none">Nothing on it yet</span>}
        </div>
        <div>
          <h3 className="d3">{list.name}</h3>
          {list.description && <p className="tile__about dim line-clamp-3">{list.description}</p>}
        </div>
        <div className="tile__foot">
          <span className="inline-flex min-w-0 items-center gap-2">
            {list.mediaTypes.map((type) => (
              <Medium key={type} type={type} label={false} />
            ))}
            <span className="min-w-0 truncate">
              {pluralize(list.itemCount, "title")}
              {list.owner && ` · by ${list.owner}`}
            </span>
          </span>
          <VisibilityChip visibility={list.visibility} />
        </div>
      </div>
    </Link>
  );
}
