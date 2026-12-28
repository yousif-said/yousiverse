import { contactEmail } from "@yousiverse/api";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DeleteAccount } from "@/components/people/delete-account";
import { SignOutButton } from "@/components/people/sign-out-button";
import { Logo } from "@/components/shell/logo";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { getSession, isSuspended } from "@/lib/session";

export const metadata: Metadata = { title: "Account suspended" };

export default async function SuspendedPage() {
  if (!(await getSession())) redirect("/sign-in?next=%2Fsuspended");
  if (!(await isSuspended())) redirect("/");

  return (
    <div className="page page--narrow">
      <Link className="brand brand--bare mb-6" href="/suspended">
        <Logo />
        <span>Yousiverse</span>
      </Link>
      <PageHeader
        title="Your account is suspended"
        lede="You can't use the app, and nobody else can see your profile or anything you wrote."
      />
      {contactEmail && (
        <p className="dim">
          If you think this is a mistake, write to{" "}
          <a className="link" href={`mailto:${contactEmail}`}>
            {contactEmail}
          </a>
        </p>
      )}
      <section className="section" aria-labelledby="yours-h">
        <SectionHead
          id="yours-h"
          title="Your data"
          sub="You can still download your data or delete your account"
        />
        <div className="flex flex-wrap gap-3">
          <a className="btn btn--soft" href="/settings/export?format=json" download>
            <Icon name="upload" />
            Download your data
          </a>
          <SignOutButton />
          <DeleteAccount />
        </div>
      </section>
    </div>
  );
}
