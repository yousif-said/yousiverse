import { ServiceMark } from "@/components/media/service-mark";
import { StatusMenu } from "@/components/media/status-menu";
import { Shelf, TitleCard } from "@/components/media/title-card";
import { SectionHead } from "@/components/ui/section-head";
import type { HomeSummary } from "@/lib/home";

export function Ready({ titles }: { titles: HomeSummary["ready"] }) {
  return (
    <section className="section" aria-labelledby="ready-h">
      <SectionHead
        id="ready-h"
        title="Ready when you are"
        sub="From your want list, streaming on your subscriptions"
        more={{ href: "/settings/subscriptions", label: "Your subscriptions" }}
      />
      <Shelf>
        {titles.map(({ service, ...title }) => (
          <TitleCard
            key={title.mediaId}
            title={title}
            meta={
              <>
                <span className="svc svc--mini">
                  <ServiceMark name={service.name} logoUrl={service.logoUrl} />
                  <span className="truncate">{service.name}</span>
                </span>
                <span className="card__acts">
                  <StatusMenu
                    mediaId={title.mediaId}
                    type={title.type}
                    title={title.title}
                    releaseDate={title.releaseDate}
                    releaseYear={title.releaseYear}
                    status="want"
                  />
                </span>
              </>
            }
          />
        ))}
      </Shelf>
    </section>
  );
}
