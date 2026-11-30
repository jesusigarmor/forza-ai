import type { Metadata } from "next";
import { Card, Inner, PageHeader } from "@/components/ui/primitives";
import { requireUser } from "@/server/auth/session";
import { hasPasswordLogin } from "@/server/services/users";
import { ChangePasswordForm, SignOutOthersButton } from "./security-forms";

export const metadata: Metadata = { title: "Security" };

export default async function SecurityPage() {
  const { user } = await requireUser();
  const hasPassword = await hasPasswordLogin(user.id);

  return (
    <>
      <PageHeader trail={["Account", "Security"]} />
      <div className="mx-auto flex w-full max-w-[720px] flex-col gap-4 px-6 py-8">
        <Card className="flex flex-col gap-4 p-[22px]">
          <div className="flex flex-col">
            <h1 className="text-[26px] font-semibold tracking-[-0.02em]">Password</h1>
            <p className="text-[13px] text-muted">
              {hasPassword
                ? "You can sign in with your email and password. Change it here."
                : "You sign in with Google only."}
            </p>
          </div>
          {hasPassword ? (
            <ChangePasswordForm />
          ) : (
            <Inner className="px-[18px] py-4 text-sm text-muted">
              You sign in with Google, so there's no Forza password. To add one, ask the admin for a reset link.
            </Inner>
          )}
        </Card>

        <Card className="flex flex-wrap items-center gap-3 p-[22px]">
          <div className="flex flex-1 basis-60 flex-col">
            <h2 className="text-base font-semibold">Other devices</h2>
            <p className="text-[13px] text-muted">Sign out everywhere except this browser.</p>
          </div>
          <SignOutOthersButton />
        </Card>
      </div>
    </>
  );
}
