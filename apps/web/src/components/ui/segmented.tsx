import { Icon, type IconName } from "./icon";

type Option<Value extends string> = { value: Value; label: string; icon?: IconName };

type Named = { labelledBy: string } | { label: string };

type Props<Value extends string> = Named & {
  options: readonly Option<Value>[];

  value: Value | undefined;
  onChange: (value: Value) => void;
};

export function Segmented<Value extends string>({
  options,
  value,
  onChange,
  ...named
}: Props<Value>) {
  return (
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
