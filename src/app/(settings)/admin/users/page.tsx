import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Card, PageHeader, Tag, type TagTone } from "@/components/ui/primitives";
import { requireAdmin } from "@/server/auth/session";
import { type InviteStatus, listInviteCodes } from "@/server/services/invites";
import { listUsers } from "@/server/services/users";
import { revokeInvite, setBanned } from "./actions";
import { CopyResetLink, CreateInviteForm } from "./admin-forms";

export const metadata: Metadata = { title: "Users & invite codes" };

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

const statusTone: Record<InviteStatus, TagTone> = {
  pending: "info",
  used: "success",
  revoked: "danger",
  expired: "neutral",
};

export default async function AdminUsersPage() {
  const { user: me } = await requireAdmin();
  const [users, invites] = await Promise.all([listUsers(), listInviteCodes()]);

  return (
    <>
      <PageHeader trail={["Admin", "Users & invite codes"]} />
      <div className="mx-auto flex w-full max-w-[960px] flex-col gap-4 px-6 py-8">
        <CreateInviteForm />

        <Card className="py-2">
          <div className="px-[22px] py-3">
            <h2 className="text-base font-semibold">Invite codes</h2>
            <p className="text-xs text-muted">Single use, valid for 7 days. Codes are shown only once when created.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="tabular w-full border-collapse text-[13px]">
              <tbody>
                {invites.length === 0 && (
                  <tr className="border-t border-border">
                    <td className="px-[22px] py-3 text-muted">No invite codes yet.</td>
                  </tr>
                )}
                {invites.map((invite) => (
                  <tr key={invite.id} className="border-t border-border">
                    <td className="px-[22px] py-2.5">{invite.label ?? <span className="text-muted">No label</span>}</td>
                    <td className="px-4 py-2.5 text-muted">{invite.role}</td>
                    <td className="px-4 py-2.5 text-muted">
                      {invite.status === "used"
                        ? `Used by ${invite.usedByName ?? invite.usedByEmail ?? "a deleted user"}`
                        : `Expires ${dateFormat.format(invite.expiresAt)}`}
                    </td>
                    <td className="px-4 py-2.5">
                      <Tag tone={statusTone[invite.status]}>{invite.status}</Tag>
                    </td>
                    <td className="px-[22px] py-2.5 text-right">
                      {invite.status === "pending" && (
                        <form action={revokeInvite}>
                          <input type="hidden" name="id" value={invite.id} />
                          <Button type="submit" variant="ghost" size="sm">
                            Revoke
                          </Button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="py-2">
          <div className="px-[22px] py-3">
            <h2 className="text-base font-semibold">Users</h2>
            <p className="text-xs text-muted">Reset links work once and expire after an hour. Send them yourself.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="tabular w-full border-collapse text-[13px]">
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-t border-border align-top">
                    <td className="px-[22px] py-2.5">
                      <div className="flex flex-col">
                        <span>{u.name}</span>
                        <span className="text-xs text-muted">{u.email}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-muted">{u.loginMethods.join(" · ") || "—"}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {u.role === "admin" && <Tag tone="info">admin</Tag>}
                        {u.banned && <Tag tone="danger">removed</Tag>}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-muted">{dateFormat.format(u.createdAt)}</td>
                    <td className="px-[22px] py-2.5">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <CopyResetLink userId={u.id} />
                        {u.id !== me.id && (
                          <form action={setBanned}>
                            <input type="hidden" name="userId" value={u.id} />
                            <input type="hidden" name="ban" value={u.banned ? "false" : "true"} />
                            <Button type="submit" variant={u.banned ? "outline" : "danger"} size="sm">
                              {u.banned ? "Restore access" : "Remove access"}
                            </Button>
                          </form>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
