import { Icon } from "@/components/ui/icon";
import { MEDIA, MEDIA_TYPES, type MediaType } from "@/lib/media";

type Props = {
  labelledBy: string;
  value: MediaType[];
  onChange: (value: MediaType[]) => void;
  /** Offers "Anything", which is what choosing none means. */
  anything?: boolean;
};

export function MediaPicks({ labelledBy, value, onChange, anything = false }: Props) {
  return (
    <fieldset className="choose choose--media min-w-0" aria-labelledby={labelledBy}>
      {anything && (
        <button
          type="button"
          className="choose__one choose__one--type"
          aria-pressed={value.length === 0}
          onClick={() => onChange([])}
        >
          Anything
        </button>
      )}
      {MEDIA_TYPES.map((type) => (
        <button
          key={type}
          type="button"
          className="choose__one choose__one--type"
          aria-pressed={value.includes(type)}
          onClick={() =>
            onChange(
              value.includes(type) ? value.filter((other) => other !== type) : [...value, type],
            )
          }
        >
          <Icon name={MEDIA[type].icon} size="sm" className={`c-${type}`} />
          {MEDIA[type].label}
        </button>
      ))}
    </fieldset>
  );
}
