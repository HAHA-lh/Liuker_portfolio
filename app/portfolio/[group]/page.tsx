import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SITE_ORIGIN } from "../../content";
import { getPortfolioGroup, portfolioGroups } from "../../portfolio-groups";
import { PortfolioFieldPage } from "./portfolio-field-page";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ group: string }>;
}): Promise<Metadata> {
  const { group: groupId } = await params;
  const group = getPortfolioGroup(groupId);
  if (!group) return { title: "Portfolio — LIUKER" };

  const title = `${group.title.zh} · ${group.title.en} — LIUKER`;
  const description = group.description.zh;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      url: `${SITE_ORIGIN}/portfolio/${group.id}`,
      images: [{ url: `${SITE_ORIGIN}/og.png`, width: 1536, height: 1024 }],
    },
  };
}

export function generateStaticParams() {
  return portfolioGroups.map((group) => ({ group: group.id }));
}

export default async function PortfolioGroupPage({
  params,
}: {
  params: Promise<{ group: string }>;
}) {
  const { group: groupId } = await params;
  const group = getPortfolioGroup(groupId);
  if (!group) notFound();

  return <PortfolioFieldPage groupId={group.id} />;
}
