import { Icon } from "@/components/ui/icon";
import { MEDIA, MEDIA_TYPES, type MediaType } from "@/lib/media";

type Props = {
  /** The id of the text that says what is being chosen: "What it covers". */
  labelledBy: string;
  value: MediaType[];
  onChange: (value: MediaType[]) => void;
};

/** The four media, each ticked or not: what a club covers, what a list is for. */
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
