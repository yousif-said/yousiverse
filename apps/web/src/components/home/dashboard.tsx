import { Suspense } from "react";
import { BecauseRowsPlaceholder } from "@/components/find/because-rows";
import { Ambient } from "@/components/ui/ambient";
import { ambientOf } from "@/lib/titles";
import { getQueryClient, trpc } from "@/trpc/server";
import { BecauseYouRated } from "./because-you-rated";
import { ComingUp } from "./coming-up";
import { FirstRun } from "./first-run";
import { Hello } from "./hello";
import { Ready } from "./ready";
import { AlsoInProgress, Resume } from "./resume";
import { FromFollowing, Notifications } from "./together";

export async function Dashboard({ name }: { name: string }) {
  const queryClient = getQueryClient();
  void queryClient.prefetchQuery(trpc.recommendations.forYou.queryOptions());
  const summary = await queryClient.fetchQuery(trpc.home.summary.queryOptions());
  if (summary.librarySize === 0) return <FirstRun name={name} summary={summary} />;

  const { today, inProgress, comingUp, ready } = summary;
  return (
    <>
      <Ambient src={inProgress.lead && ambientOf(inProgress.lead)} tone={inProgress.lead} />
      <div className="page home">
        <Hello name={name} today={today} />
        <Resume inProgress={inProgress} today={today} />
        <Notifications summary={summary} />
        <AlsoInProgress inProgress={inProgress} today={today} />
        {comingUp.length > 0 && <ComingUp entries={comingUp} />}
        {ready.length > 0 && <Ready titles={ready} />}
        <FromFollowing summary={summary} />
        <Suspense fallback={<BecauseRowsPlaceholder />}>
          <BecauseYouRated />
        </Suspense>
      </div>
    </>
  );
}
