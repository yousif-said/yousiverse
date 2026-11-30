import type { Metadata } from "next";
import { SettingsView } from "@/components/people/settings-view";

export const metadata: Metadata = { title: "Settings" };

/** Settings open on the profile. The other pages are at `/settings/<section>`. */
export default function SettingsPage() {
  return <SettingsView section="profile" />;
}
