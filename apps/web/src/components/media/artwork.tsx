import { type ImageSize, imageAt } from "@yousiverse/integrations/images";
import { cn } from "cn";
import { type CSSProperties, ViewTransition } from "react";
import { Icon } from "@/components/ui/icon";
import { type LibraryStatus, STATUS_ICONS, statusLabel } from "@/lib/library";
import { mediaPath } from "@/lib/media";
import { glowStyle, morphName, ratioOf, type TitleArt } from "@/lib/titles";
import { ArtImage } from "./art-image";
import { ArtLink } from "./art-link";

type Props = {
  title: TitleArt;
  size?: ImageSize;
  link?: boolean;
  decorative?: boolean;
  status?: LibraryStatus | null;
  priority?: boolean;
  arrives?: boolean;
  className?: string;
  style?: CSSProperties;
};

export function Artwork({
  title,
  size = "medium",
  link = true,
  decorative = false,
  status,
  priority = false,
  arrives = false,
  className,
  style,
}: Props) {
  const source = title.type === "tv" ? (title.backdropUrl ?? title.posterUrl) : title.posterUrl;
  const classes = cn(
    "art",
    `art--${title.type}`,
    !source && "art--blank",
    !source && title.artHue == null && "art--generic",
    className,
  );
  const unmeasured = source && title.artHue == null;
  const measuring = unmeasured ? { "data-measure": imageAt(source, "small") } : {};
  const styles = {
    "--ratio": ratioOf(title),
    ...(unmeasured ? {} : glowStyle(title)),
    ...style,
  } as CSSProperties;
  const content = (
    <>
      {source && (
        <ArtImage
          src={imageAt(source, size)}
          priority={priority}
          title={title.type === "tv" ? null : title.title}
        />
      )}
      {(title.type === "tv" || !source) && <span className="art__title">{title.title}</span>}
      {status && (
        <span className="art__check" title={statusLabel(status, title.type)}>
          <Icon name={STATUS_ICONS[status]} />
          <span className="sr-only">{statusLabel(status, title.type)}</span>
        </span>
      )}
    </>
  );

  if (!link) {
    const picture = (
      <div className={classes} style={styles} {...measuring}>
        {content}
      </div>
    );
    if (!arrives) return picture;
    return (
      <ViewTransition name={morphName(title)} share="morph" default="none">
        {picture}
      </ViewTransition>
    );
  }
  const heroSource = title.backdropUrl ?? title.posterUrl;
  const posterLarge =
    title.type !== "tv" && title.posterUrl && title.posterUrl !== heroSource
      ? imageAt(title.posterUrl, "large")
      : undefined;
  return (
    <ArtLink
      href={mediaPath(title.type, title.providerId)}
      morph={morphName(title)}
      className={classes}
      style={styles}
      data-preload-img={heroSource ? imageAt(heroSource, "large") : undefined}
      data-preload-poster={posterLarge}
      {...measuring}
      {...(decorative ? { "aria-hidden": true, tabIndex: -1 } : { "aria-label": title.title })}
    >
      {content}
    </ArtLink>
  );
}

export function Thumb({ className, size = "small", ...props }: Props) {
  return <Artwork {...props} size={size} className={cn("thumb", className)} />;
}
