import { Logo } from "@/components/shell/logo";
import { getQueryClient, trpc } from "@/trpc/server";
import { WelcomeSteps } from "./welcome-steps";

/**
 * What someone new sees before the app. Everyone passes through it, whichever way they signed in,
 * so every account is set up the same.
 */
export async function Welcome() {
  const queryClient = getQueryClient();
  const [profile, services] = await Promise.all([
    queryClient.fetchQuery(trpc.profiles.me.queryOptions()),
    queryClient.fetchQuery(trpc.subscriptions.services.queryOptions()),
  ]);

  return (
    <div className="welcome">
      <div className="welcome__card">
        <span className="brand" style={{ padding: 0 }}>
          <Logo large />
          <span>Yousiverse</span>
        </span>
        <WelcomeSteps profile={profile} services={services} />
      </div>
    </div>
  );
}
