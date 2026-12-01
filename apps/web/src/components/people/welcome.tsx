import { headers } from "next/headers";
import { Logo } from "@/components/shell/logo";
import { getQueryClient, trpc } from "@/trpc/server";
import { ProfileForm } from "./profile-form";
import { SignOutButton } from "./sign-out-button";

/**
 * The one step between signing up and the app: a name and a username. Everyone passes through
 * it, whichever way they signed in, so every account is set up the same.
 */
export async function Welcome() {
  const [profile, requestHeaders] = await Promise.all([
    getQueryClient().fetchQuery(trpc.profiles.me.queryOptions()),
    headers(),
  ]);

  return (
    <div className="welcome">
      <div className="welcome__card">
        <span className="brand" style={{ padding: 0 }}>
          <Logo />
          <span>Yousiverse</span>
        </span>
        <div>
          <h1 className="d2">Who are you here?</h1>
          <p className="lede" style={{ marginTop: 10 }}>
            Your name and username go beside your reviews, lists, and clubs. You can change them
            later. Your email is never shown.
          </p>
        </div>
        <ProfileForm initialProfile={profile} host={requestHeaders.get("host")} welcome />
        <div className="welcome__out">
          <span className="hint">Not you?</span>
          <SignOutButton />
        </div>
      </div>
    </div>
  );
}
