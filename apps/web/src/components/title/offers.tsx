import { Icon } from "@/components/ui/icon";
import { untilLabel } from "@/lib/days";
import { formatDate } from "@/lib/format";

export const OUTBOUND = { target: "_blank", rel: "noopener noreferrer" } as const;

export function NewTab() {
  return <span className="sr-only"> (opens in a new tab)</span>;
}

export function OffersLoading({ children }: { children: string }) {
  return (
    <div className="offers offers--loading skel" aria-busy="true">
      <span className="sr-only">{children}</span>
    </div>
  );
}

export function OffersNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="note">
      <Icon name="info" />
      <span>{children}</span>
    </div>
  );
}

type ComingOutProps = {
  label: string;
  date: string;

  note: string;
  action?: React.ReactNode;
};

export function ComingOut({ label, date, note, action }: ComingOutProps) {
  return (
    <div className="offers">
      <div className="offers__now">
        <div>
          <span className="label">{label}</span>
          <div className="d3">{formatDate(date)}</div>
          <p>
            {untilLabel(date)}. {note}
          </p>
        </div>
        {action}
      </div>
    </div>
  );
}
