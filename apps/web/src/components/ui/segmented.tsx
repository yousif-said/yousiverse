import { Icon, type IconName } from "./icon";

type Option<Value extends string> = { value: Value; label: string; icon?: IconName };

/** The id of the text that says what is being chosen, or a name for it when no text says it. */
type Named = { labelledBy: string } | { label: string };

type Props<Value extends string> = Named & {
  options: readonly Option<Value>[];
  /** Undefined while nothing has been chosen yet. */
  value: Value | undefined;
  onChange: (value: Value) => void;
};

/** A choice of one from a few, all on show: who can see a list, who can join a club. */
export function Segmented<Value extends string>({
  options,
  value,
  onChange,
  ...named
}: Props<Value>) {
  return (
    // A fieldset refuses to be narrower than its contents unless told it may be.
    <fieldset
      className="seg min-w-0"
      aria-labelledby={"labelledBy" in named ? named.labelledBy : undefined}
      aria-label={"label" in named ? named.label : undefined}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.icon && <Icon name={option.icon} size="sm" />}
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}
