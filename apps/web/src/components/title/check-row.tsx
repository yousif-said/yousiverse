import { Icon } from "@/components/ui/icon";

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  name: string;
  sub: React.ReactNode;
  leading?: React.ReactNode;
  disabled?: boolean;
};

export function CheckRow({ checked, onChange, name, sub, leading, disabled }: Props) {
  return (
    <li>
      {/* biome-ignore lint/a11y/useSemanticElements: the whole row is the control, drawn with the design's own tick. */}
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        disabled={disabled}
        className="row"
        style={{
          gridTemplateColumns: leading ? "auto auto minmax(0, 1fr)" : "auto minmax(0, 1fr)",
        }}
        onClick={() => onChange(!checked)}
      >
        <span className="tick">
          <Icon name="check" />
        </span>
        {leading}
        <span className="min-w-0">
          <span className="row__title block">{name}</span>
          <span className="row__sub">{sub}</span>
        </span>
      </button>
    </li>
  );
}
