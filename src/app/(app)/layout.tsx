import { Sidebar } from "@/components/shell/sidebar";
import { requireUser } from "@/server/auth/session";
import { getConnectionSummary } from "@/server/services/connections";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  const connection = await getConnectionSummary(user.id);
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <Sidebar
        mode="app"
        connection={connection}
        user={{ name: user.name, email: user.email, image: user.image, role: user.role }}
      />
      <main className="flex min-w-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
