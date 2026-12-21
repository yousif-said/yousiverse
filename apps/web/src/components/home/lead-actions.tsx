import { RatingInDialog } from "@/components/title/episode-rating";

type Props = {
  episodeId: string;
  episodeNumber: number;
  name: string;
  place: string;
  episodeHref: string;
};

export function LeadActions({ episodeId, episodeNumber, name, place, episodeHref }: Props) {
  return (
    <div className="mt-2 flex flex-wrap gap-2.5">
      <RatingInDialog target={{ episodeId }} name={name} place={place} href={episodeHref}>
        <button type="button" className="btn btn--primary">
          Rate episode {episodeNumber}
        </button>
      </RatingInDialog>
    </div>
  );
}
