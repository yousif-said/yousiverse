import { VISIBILITY, type Visibility } from "@/lib/visibility";
import { Icon } from "./icon";

export function VisibilityChip({ visibility }: { visibility: Visibility }) {
  const { label, icon } = VISIBILITY[visibility];
  return (
    <span className="chip">
      <Icon name={icon} size="sm" />
      {label}
    </span>
  );
}
