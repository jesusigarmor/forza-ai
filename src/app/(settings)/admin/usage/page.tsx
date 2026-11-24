import { ComingSoon } from "@/components/shell/coming-soon";
import { upcoming } from "@/components/shell/nav";
import { requireAdmin } from "@/server/auth/session";

export default async function UsagePage() {
  await requireAdmin();
  // biome-ignore lint/style/noNonNullAssertion: static key defined in nav.ts
  return <ComingSoon {...upcoming["admin/usage"]!} />;
}
