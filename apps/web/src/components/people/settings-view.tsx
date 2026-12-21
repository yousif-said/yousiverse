import { headers } from "next/headers";
import Link from "next/link";
import { AlertEmailsSwitch } from "@/components/alerts/alert-emails-switch";
import { BlockedPeople } from "@/components/safety/blocked-people";
import { Icon } from "@/components/ui/icon";
import { LinkTabs } from "@/components/ui/link-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { formatDay } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";
import { AppearanceChoice } from "./appearance-choice";
import { ChangeEmail } from "./change-email";
import { DeleteAccount } from "./delete-account";
import { PicturePicker } from "./picture-picker";
import { ProfileForm } from "./profile-form";
import { SignOutButton } from "./sign-out-button";
import { SubscriptionTiles } from "./subscription-tiles";
import { UsualVisibility } from "./usual-visibility";

export const SETTINGS_SECTIONS = [
  { id: "profile", title: "Profile" },
  { id: "privacy", title: "Privacy" },
  { id: "subscriptions", title: "Subscriptions" },
  { id: "appearance", title: "Appearance" },
  { id: "emails", title: "Alert emails" },
  { id: "blocked", title: "Blocked" },
  { id: "data", title: "Your data" },
  { id: "sign-in", title: "Sign-in" },
] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]["id"];

export function isSettingsSection(value: unknown): value is SettingsSection {
  return SETTINGS_SECTIONS.some((section) => section.id === value);
}

export const settingsPath = (section: SettingsSection) =>
  section === "profile" ? "/settings" : `/settings/${section}`;

const SUBS: Partial<Record<SettingsSection, string>> = {
  subscriptions: "Select your subscriptions",
  blocked: "Blocked users are not notified",
};

async function Profile() {
  const [profile, requestHeaders] = await Promise.all([
    getQueryClient().fetchQuery(trpc.profiles.me.queryOptions()),
    headers(),
  ]);
  return (
    <>
      <PicturePicker me={profile} />
      <ProfileForm initialProfile={profile} host={requestHeaders.get("host")} />
    </>
  );
}

async function Privacy() {
  const me = await getQueryClient().fetchQuery(trpc.profiles.me.queryOptions());
  return (
    <>
      <UsualVisibility initial={me.defaultVisibility} />
      <p className="hint" style={{ marginTop: 16 }}>
        <Link className="link" href="/privacy">
          Privacy information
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

async function EmailsSwitch() {
  const alerts = await getQueryClient().fetchQuery(trpc.alerts.mine.queryOptions());
  return <AlertEmailsSwitch enabled={alerts.emails} />;
}

async function Blocked() {
  const blocked = await getQueryClient().fetchQuery(trpc.safety.blocked.queryOptions());
  return <BlockedPeople people={blocked} />;
}

function Data() {
  return (
    <div className="flex flex-col gap-4">
      <p className="dim">Download a copy of your library, ratings, reviews, and lists</p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <a className="btn btn--soft" href="/settings/export?format=json" download>
          <Icon name="upload" />
          Download JSON
        </a>
        <a className="btn btn--soft" href="/settings/export?format=csv" download>
          <Icon name="upload" />
          Download CSV
        </a>
        <a className="btn btn--soft" href="/settings/export?format=md" download>
          <Icon name="upload" />
          Download Markdown
        </a>
        <Link className="btn btn--soft" href="/import">
          <Icon name="import" />
          Import your history
        </Link>
      </div>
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
            <b className="mono">{formatDay(user.createdAt)}</b>
          </dd>
        </div>
        <div className="kv">
          <dt className="dim">Sign-in methods</dt>
          <dd className="text-right">
            <b>Google or email link</b>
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

export async function SettingsView({ section }: { section: SettingsSection }) {
  const { user } = await requireSession(settingsPath(section));
  const title = SETTINGS_SECTIONS.find((each) => each.id === section)?.title;
  const sub = SUBS[section];

  return (
    <div className="page">
      <PageHeader title="Settings" />
      <LinkTabs
        label="Settings"
        choices={SETTINGS_SECTIONS.map((each) => ({
          href: settingsPath(each.id),
          label: each.title,
          current: each.id === section,
        }))}
      />
      <section className="set__sec" aria-labelledby="settings-section">
        <h2 className="sr-only" id="settings-section">
          {title}
        </h2>
        {sub && <p className="dim">{sub}</p>}
        {section === "emails" && (
          <div className="kv">
            <b>Email me</b>
            <EmailsSwitch />
          </div>
        )}
        {section === "profile" && <Profile />}
        {section === "privacy" && <Privacy />}
        {section === "subscriptions" && <Subscriptions />}
        {section === "appearance" && <AppearanceChoice />}
        {section === "blocked" && <Blocked />}
        {section === "data" && <Data />}
        {section === "sign-in" && <SignIn user={user} />}
      </section>
    </div>
  );
}
