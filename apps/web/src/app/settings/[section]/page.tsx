import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  isSettingsSection,
  SETTINGS_SECTIONS,
  SettingsView,
} from "@/components/people/settings-view";

type Props = PageProps<"/settings/[section]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section } = await params;
  const title = SETTINGS_SECTIONS.find((each) => each.id === section)?.title;
  return { title: title ? `${title} · Settings` : "Settings" };
}

export default async function SettingsSectionPage({ params }: Props) {
  const { section } = await params;
  if (!isSettingsSection(section)) notFound();
  return <SettingsView section={section} />;
}
