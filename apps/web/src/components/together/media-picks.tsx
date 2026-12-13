import { Icon } from "@/components/ui/icon";
import { MEDIA, MEDIA_TYPES, type MediaType } from "@/lib/media";

type Props = {
  labelledBy: string;
  value: MediaType[];
  onChange: (value: MediaType[]) => void;
};

export function MediaPicks({ labelledBy, value, onChange }: Props) {
  return (
    <fieldset className="picks min-w-0" aria-labelledby={labelledBy}>
      {MEDIA_TYPES.map((type) => (
        <button
          key={type}
          type="button"
          aria-pressed={value.includes(type)}
          onClick={() =>
            onChange(
              value.includes(type) ? value.filter((other) => other !== type) : [...value, type],
            )
          }
        >
          <span className={`c-${type}`}>
            <Icon name={MEDIA[type].icon} size="lg" />
          </span>
          {MEDIA[type].label}
        </button>
      ))}
    </fieldset>
  );
}
