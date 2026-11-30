import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/primitives";
import { requireUser } from "@/server/auth/session";
import { getAthleteProfile } from "@/server/services/users";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const { user } = await requireUser();
  const profile = await getAthleteProfile(user.id);

  return (
    <>
      <PageHeader trail={["Account", "Profile"]} />
      <div className="mx-auto w-full max-w-[720px] px-6 py-8">
        <ProfileForm
          email={user.email}
          initial={{
            name: user.name,
            units: profile?.units ?? "metric",
            birthYear: profile?.birthYear ?? null,
            weightKg: profile?.weightKg ?? null,
            heightCm: profile?.heightCm ?? null,
          }}
        />
      </div>
    </>
  );
}
