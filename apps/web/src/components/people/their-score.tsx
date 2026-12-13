import { Meter, Score } from "@/components/media/score";
import { formatRating } from "@/lib/format";

type Props = {
  value: number | null;

  username: string;

  mine?: boolean;
};

export function TheirScore({ value, username, mine = false }: Props) {
  if (mine) return <Score value={value} />;
  if (value === null) return null;
  return (
    <span className="score score--mine" title={`@${username}'s rating`}>
      <Meter value={(value / 40) * 100} />
      <span className="sr-only">Rated </span>
      {formatRating(value)}
    </span>
  );
}
