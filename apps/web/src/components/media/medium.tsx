import { cn } from "cn";
import { Icon } from "@/components/ui/icon";
import { MEDIA, type MediaType } from "@/lib/media";

type Props = {
  type: MediaType;

  label?: boolean;
  className?: string;
};

export function Medium({ type, label = true, className }: Props) {
  return (
    <span className={cn("med", `med--${type}`, className)}>
      <Icon name={MEDIA[type].icon} size="sm" />
      {label ? MEDIA[type].one : <span className="sr-only">{MEDIA[type].one}</span>}
    </span>
  );
}
