import type { Metadata } from "next";
import { AccountView } from "@/components/people/account-view";

export const metadata: Metadata = { title: "Account" };

/** The account area opens on the profile. Its other pages are at `/account/<section>`. */
export default function AccountPage() {
  return <AccountView section="profile" />;
}
