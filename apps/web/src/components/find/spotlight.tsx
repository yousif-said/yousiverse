import { imageAt } from "@yousiverse/integrations/images";
import { cn } from "cn";
import Link from "next/link";
import { Artwork } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { StatusMenu } from "@/components/media/status-menu";
import { Deck } from "@/components/ui/deck";
import { Icon } from "@/components/ui/icon";
import type { LibraryStatus } from "@/lib/library";
import { mediaPath } from "@/lib/media";
import { type TitleArt, titleKey } from "@/lib/titles";

export type SpotlitTitle = TitleArt & {
  releaseDate: string | null;
  status: LibraryStatus | null;
  authors?: string[];
};

type Props = {
  /** What brought these titles here, in two or three words: "Featured today", "Best match". */
  label: string;
  titles: SpotlitTitle[];
};

export function Spotlight({ label, titles }: Props) {
  if (titles.length === 0) return null;
  return (
    <Deck className="spot-deck" label={label}>
      {titles.map((title, index) => {
        // The wide picture goes behind, sharp; without one, the cover does, as nothing but its colors.
        const wide = title.backdropUrl;
        const behind = wide ?? title.posterUrl;
        return (
          <div key={titleKey(title)} className="spot night">
            {behind && (
              // biome-ignore lint/performance/noImgElement: provider CDNs serve sized images.
              <img
                className={cn("spot__bg", !wide && "spot__bg--cover")}
                src={imageAt(behind, wide ? "large" : "small")}
                alt=""
                loading={index === 0 ? undefined : "lazy"}
              />
            )}
            <div className="spot__scrim" />
            {wide && (
              <Link
                className="spot__pic"
                href={mediaPath(title.type, title.providerId)}
                prefetch={false}
                aria-hidden="true"
                tabIndex={-1}
              />
            )}
            <p className="spot__flag">
              <Icon name="spark" size="sm" />
              {label}
            </p>
            <div className="spot__in">
              {!(wide && title.type === "tv") && (
                <Artwork title={title} size="large" decorative className="spot__art" />
              )}
              <div className="min-w-0 spot__body">
                <div className="spot__eyebrow">
                  <Medium type={title.type} />
                  {title.releaseYear && <span className="mono">{title.releaseYear}</span>}
                  {title.authors?.[0] && <span>{title.authors[0]}</span>}
                </div>
                <h2 className="d2">
                  <Link
                    className="spot__title"
                    href={mediaPath(title.type, title.providerId)}
                    prefetch={false}
                  >
                    {title.title}
                  </Link>
                </h2>
                <div className="spot__acts">
                  <StatusMenu
                    type={title.type}
                    providerId={title.providerId}
                    title={title.title}
                    releaseDate={title.releaseDate}
                    releaseYear={title.releaseYear}
                    status={title.status}
                    variant="button"
                  />
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </Deck>
  );
}
