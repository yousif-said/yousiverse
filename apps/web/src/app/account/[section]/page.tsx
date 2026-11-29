import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ACCOUNT_SECTIONS, AccountView, isAccountSection } from "@/components/people/account-view";

type Props = PageProps<"/account/[section]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section } = await params;
  const title = ACCOUNT_SECTIONS.find((each) => each.id === section)?.title;
  return { title: title ? `${title} · Account` : "Account" };
}

export default async function AccountSectionPage({ params }: Props) {
  const { section } = await params;
  if (!isAccountSection(section)) notFound();
  return <AccountView section={section} />;
}
