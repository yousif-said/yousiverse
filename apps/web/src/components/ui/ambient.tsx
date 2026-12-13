import { imageAt } from "@yousiverse/integrations/images";

export function Ambient({ src }: { src: string | null | undefined }) {
  if (!src) return null;
  return (
    <div className="ambient" aria-hidden="true">
      <div
        className="ambient__img"
        style={{ backgroundImage: `url("${imageAt(src, "small")}")` }}
      />
    </div>
  );
}
