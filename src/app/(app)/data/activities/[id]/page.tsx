import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/primitives";
import { requireUser } from "@/server/auth/session";
import { getActivity } from "@/server/services/activities";
import { getAthleteProfile } from "@/server/services/users";
import { ActivityPanel } from "../activity-panel";

export const metadata: Metadata = { title: "Activity" };

/** Full-page activity view (shareable URL, room for splits now and a map later). */
export default async function ActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireUser();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id)) notFound();
  const [activity, profile] = await Promise.all([getActivity(user.id, id), getAthleteProfile(user.id)]);
  if (!activity) notFound();

  return (
    <>
      <PageHeader trail={["Data", "Activities", activity.name ?? "Activity"]} />
      <div className="mx-auto w-full max-w-[1000px] px-6 py-8">
        <ActivityPanel
          activity={activity}
          units={profile?.units ?? "metric"}
          closeHref={`/data/activities?selected=${activity.id}`}
          wide
        />
      </div>
    </>
  );
}
