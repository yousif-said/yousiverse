import { imageAt } from "@yousiverse/integrations/images";
import Link from "next/link";
import { type CSSProperties, useId } from "react";
import { Medium } from "@/components/media/medium";
import { Meter } from "@/components/media/score";
import { pluralize } from "@/lib/format";
import { pageLead, tileLead, type UniverseSummary, universePath } from "@/lib/links";
import { toneStyle } from "@/lib/titles";

type Props = {
  universe: UniverseSummary;
  finished: number;
  heading?: "h2" | "h3";
};

const PLAIN = { "--tone-s": 0 } as CSSProperties;

export function UniverseTile({ universe, finished, heading: Heading = "h3" }: Props) {
  const headingId = useId();
  const { titles } = universe;
  const lead = tileLead(titles);
  const wide = pageLead(titles);
  const picture = wide?.backdropUrl ?? wide?.posterUrl;
  const mediums = [...new Set(titles.map((title) => title.type))];

  return (
    <Link
      className="tile tile--universe toned"
      href={universePath(universe.id)}
      style={lead?.artHue == null ? PLAIN : toneStyle(lead)}
      aria-labelledby={headingId}
    >
      <div className="tile__body">
        <div className="tile__picture">
          {picture && (
            // biome-ignore lint/performance/noImgElement: provider CDNs already serve sized images, so Next's optimizer would only add cost.
            <img src={imageAt(picture, "medium")} alt="" loading="lazy" />
          )}
        </div>
        <div>
          <Heading className="d3" id={headingId}>
            {universe.name}
          </Heading>
          {universe.description && (
            <p className="tile__about dim line-clamp-3">{universe.description}</p>
          )}
        </div>
        <div className="tile__foot">
          <span className="inline-flex gap-2">
            {mediums.map((type) => (
              <Medium key={type} type={type} label={false} />
            ))}
            <span>{pluralize(titles.length, "title")}</span>
          </span>
          <span className="score score--mine" title="Completed titles">
            <Meter value={(finished / titles.length) * 100} />
            You: {finished} of {titles.length}
            <span className="sr-only"> finished</span>
          </span>
        </div>
      </div>
    </Link>
  );
}
