import { Icon } from "@/components/ui/icon";

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  name: string;
  /** The line under the name: how many titles, who can see it, why it cannot be ticked. */
  sub: React.ReactNode;
  /** It cannot be chosen: a list that is not for this kind of title. */
  disabled?: boolean;
};

/** One choice in a dialog that is ticked or not: a list that holds the title, a club that picked it. */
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
