import { Icon } from "@/components/ui/icon";

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  name: string;

  sub: React.ReactNode;

  disabled?: boolean;
};

export function CheckRow({ checked, onChange, name, sub, disabled }: Props) {
  return (
    <li>
      {/* biome-ignore lint/a11y/useSemanticElements: the whole row is the control, drawn with the design's own tick. */}
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        disabled={disabled}
        className="row"
        style={{ gridTemplateColumns: "auto minmax(0, 1fr)" }}
        onClick={() => onChange(!checked)}
      >
        <span className="tick">
          <Icon name="check" />
        </span>
        <span>
          <span className="row__title block">{name}</span>
          <span className="row__sub">{sub}</span>
        </span>
      </button>
    </li>
  );
}
