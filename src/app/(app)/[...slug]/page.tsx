import { notFound } from "next/navigation";
import { ComingSoon } from "@/components/shell/coming-soon";
import { upcoming } from "@/components/shell/nav";

/** Placeholder for app sections that arrive in later build steps. */
export default async function UpcomingPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const page = upcoming[slug.join("/")];
  if (!page) notFound();
  return <ComingSoon {...page} />;
}
