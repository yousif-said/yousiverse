import type { Metadata } from "next";
import { UnsubscribeButton } from "@/components/alerts/unsubscribe-button";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Stop alert emails", robots: { index: false } };

export default async function UnsubscribePage({ searchParams }: PageProps<"/alerts/unsubscribe">) {
  const { token } = await searchParams;
  const hasToken = typeof token === "string" && token !== "";

  return (
    <div className="page page--narrow">
      <PageHeader
        title="Stop alert emails"
        lede={
          hasToken
            ? "Turn off alert emails from Yousiverse. You'll still receive sign-in emails."
            : "Invalid unsubscribe link. Open the link from an alert email, or turn off emails in Notifications."
        }
      />
      {hasToken && <UnsubscribeButton token={token} />}
    </div>
  );
}
