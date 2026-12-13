import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { SectionHead } from "@/components/ui/section-head";
import { creatorPath, JOB_LABELS } from "@/lib/creators";
import { getQueryClient, trpc } from "@/trpc/server";

export async function CastAndCrew({ mediaId }: { mediaId: string }) {
  const makers = await getQueryClient().fetchQuery(trpc.creators.ofTitle.queryOptions({ mediaId }));
  if (makers.length === 0) return null;

  const people = new Map<string, (typeof makers)[number] & { did: string[] }>();
  for (const maker of makers) {
    const did = maker.job === "cast" ? (maker.character ?? "Cast") : JOB_LABELS[maker.job];
    const known = people.get(maker.id);
    if (known) known.did.push(did);
    else people.set(maker.id, { ...maker, did: [did] });
  }

  return (
    <section aria-labelledby="makers-h">
      <SectionHead title="Cast and crew" id="makers-h" />
      <ul className="makers">
        {[...people.values()].map((person) => (
          <li key={person.id}>
            <Link className="maker" href={creatorPath(person.kind, person.id)}>
              <Avatar
                username={person.name}
                name={person.name}
                picture={person.photoUrl}
                title={person.name}
                size={64}
              />
              <span className="maker__name">{person.name}</span>
              <span className="maker__did">{person.did.join(", ")}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
