import { headers } from "next/headers";
import Link from "next/link";
import { AlertEmailsSwitch } from "@/components/alerts/alert-emails-switch";
import { BlockedPeople } from "@/components/safety/blocked-people";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { formatDay } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";
import { AppearanceChoice } from "./appearance-choice";
import { ChangeEmail } from "./change-email";
import { DeleteAccount } from "./delete-account";
import { ProfileForm } from "./profile-form";
import { SignOutButton } from "./sign-out-button";
import { SubscriptionTiles } from "./subscription-tiles";
import { UsualVisibility } from "./usual-visibility";

/** The pages of Settings, in the order its menu lists them. The first is `/settings`. */
export const SETTINGS_SECTIONS = [
  { id: "profile", title: "Profile" },
  { id: "privacy", title: "Privacy" },
  { id: "subscriptions", title: "Subscriptions" },
  { id: "appearance", title: "Appearance" },
  { id: "emails", title: "Emails" },
  { id: "blocked", title: "Blocked people" },
  { id: "data", title: "Your data" },
  { id: "sign-in", title: "Sign-in" },
] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]["id"];

export function isSettingsSection(value: unknown): value is SettingsSection {
  return SETTINGS_SECTIONS.some((section) => section.id === value);
}

export const settingsPath = (section: SettingsSection) =>
  section === "profile" ? "/settings" : `/settings/${section}`;

/** What each page is for, under its heading. */
const SUBS: Partial<Record<SettingsSection, string>> = {
  profile:
    "Your reviews and lists are credited to your username, and your profile shows your name. Your email is never shown.",
  privacy:
    "Who sees what you add from now on, unless you choose differently for one thing. What you have already added keeps the setting it has.",
  subscriptions:
    "Tick the services you pay for. Movie and show pages then put what you can already watch first. Only you can see this.",
  blocked:
    "Someone you block cannot see your profile, reviews, lists, or activity, and you do not see theirs. They are not told.",
  data: "Everything you have put here in one file: your library, ratings, reviews, lists, follows, and alerts. Or bring your history in from somewhere else.",
};

async function Profile() {
  const [profile, requestHeaders] = await Promise.all([
    getQueryClient().fetchQuery(trpc.profiles.me.queryOptions()),
    headers(),
  ]);
  return <ProfileForm initialProfile={profile} host={requestHeaders.get("host")} />;
}

async function Privacy() {
  const me = await getQueryClient().fetchQuery(trpc.profiles.me.queryOptions());
  return (
    <>
      <UsualVisibility initial={me.defaultVisibility} />
      <p className="hint" style={{ marginTop: 16 }}>
        <Link className="link" href="/privacy">
          What Yousiverse keeps about you, and who can see it
        </Link>
      </p>
    </>
  );
}

async function Subscriptions() {
  const services = await getQueryClient().fetchQuery(trpc.subscriptions.services.queryOptions());
  if (services) return <SubscriptionTiles initialServices={services} />;
  return (
    <div className="note">
      <Icon name="info" />
      <span>The list of services could not be loaded right now. Try again in a little while.</span>
    </div>
  );
}

async function Emails() {
  const alerts = await getQueryClient().fetchQuery(trpc.alerts.mine.queryOptions());
  return (
    <div className="kv">
      <div>
        <b>Alert emails</b>
        <p>
          One email a morning when something you are waiting for comes through. With this off,
          alerts still show on the Alerts page.
        </p>
      </div>
      <AlertEmailsSwitch enabled={alerts.emails} />
    </div>
  );
}

async function Blocked() {
  const blocked = await getQueryClient().fetchQuery(trpc.safety.blocked.queryOptions());
  return <BlockedPeople people={blocked} />;
}

function Data() {
  return (
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
      <a className="btn btn--soft" href="/settings/export" download>
        <Icon name="upload" />
        Download your data
      </a>
      <Link className="btn btn--soft" href="/import">
        <Icon name="import" />
        Import your history
      </Link>
    </div>
  );
}

function SignIn({ user }: { user: { email: string; createdAt: Date } }) {
  return (
    <>
      <dl>
        <div className="kv">
          <dt className="dim">Email</dt>
          <dd className="min-w-0 wrap-anywhere text-right">
            <b>{user.email}</b>
          </dd>
        </div>
        <div className="kv">
          <dt className="dim">Joined</dt>
          <dd>
            <b>{formatDay(user.createdAt)}</b>
          </dd>
        </div>
        <div className="kv">
          <dt className="dim">Signs in with</dt>
          <dd className="text-right">
            <b>Google, or a link sent by email</b>
          </dd>
        </div>
      </dl>
      <ChangeEmail current={user.email} />
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <SignOutButton />
        <DeleteAccount />
      </div>
    </>
  );
}

/**
 * One page of Settings, with the menu of all of them beside it. Each has its own
 * address, so nothing is reached by scrolling past everything else.
 */
export async function SettingsView({ section }: { section: SettingsSection }) {
  const { user } = await requireSession(settingsPath(section));
  const title = SETTINGS_SECTIONS.find((each) => each.id === section)?.title;
  const sub = SUBS[section];

  return (
    <div className="page">
      <PageHeader title="Settings" />
      <div className="set">
        <nav className="set__nav" aria-label="Settings">
          {SETTINGS_SECTIONS.map((each) => (
            <Link
              key={each.id}
              href={settingsPath(each.id)}
              aria-current={each.id === section ? "page" : undefined}
            >
              {each.title}
            </Link>
          ))}
        </nav>
        <section className="set__sec" aria-labelledby="settings-section">
          <div>
            <h2 className="d3" id="settings-section">
              {title}
            </h2>
            {sub && <p className="sh__sub">{sub}</p>}
          </div>
          {section === "profile" && <Profile />}
          {section === "privacy" && <Privacy />}
          {section === "subscriptions" && <Subscriptions />}
          {section === "appearance" && <AppearanceChoice />}
          {section === "emails" && <Emails />}
          {section === "blocked" && <Blocked />}
          {section === "data" && <Data />}
          {section === "sign-in" && <SignIn user={user} />}
        </section>
      </div>
    </div>
  );
}
