"use client";

import { ArrowLeft, Bell, CalendarDays, LayoutGrid, MessageCircle, Plus, SquarePen, Table2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ForzaMark } from "@/components/brand";
import { cn } from "@/lib/cn";
import { appNav, type NavIcon, type NavNode, type NavSection, settingsNav } from "./nav";
import { ProfileMenu, type ShellConnection, type ShellUser } from "./profile-menu";

const icons: Record<NavIcon, React.ComponentType<{ className?: string }>> = {
  coach: MessageCircle,
  suggestions: Bell,
  dashboard: LayoutGrid,
  data: Table2,
  plans: CalendarDays,
  back: ArrowLeft,
};

function containsPath(node: NavNode, pathname: string): boolean {
  return node.href === pathname || (node.children ?? []).some((c) => containsPath(c, pathname));
}

function Caret({ open }: { open: boolean }) {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn("shrink-0 text-subtle transition-transform", open && "rotate-90")}
    >
      <path d="M8 5v14l9-7z" />
    </svg>
  );
}

const rowClass =
  "flex h-7 items-center gap-2 rounded-md px-2 text-[13px] text-muted hover:bg-card hover:text-foreground";

function TreeNode({ node, depth, pathname }: { node: NavNode; depth: number; pathname: string }) {
  const [open, setOpen] = useState(() => containsPath(node, pathname) || depth === 0);
  const Icon = node.icon ? icons[node.icon] : null;
  const indent = { paddingLeft: depth === 0 ? 8 : 12 + depth * 18 };

  if (node.children) {
    return (
      <li>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className={cn(rowClass, "w-full", open && "text-foreground")}
          style={indent}
        >
          <Caret open={open} />
          {Icon && <Icon className="size-[15px]" />}
          {node.label}
        </button>
        {open && (
          <ul className="flex flex-col gap-px">
            {node.children.map((child) => (
              <TreeNode key={child.label} node={child} depth={depth + 1} pathname={pathname} />
            ))}
          </ul>
        )}
      </li>
    );
  }

  const active = node.href === pathname || Boolean(node.match && pathname.startsWith(node.match));
  return (
    <li>
      <Link
        href={node.href ?? "#"}
        aria-current={active ? "page" : undefined}
        className={cn(rowClass, active && "bg-hover text-foreground")}
        style={depth === 0 ? indent : { paddingLeft: 30 + (depth - 1) * 18 }}
      >
        {Icon && <Icon className="size-[15px]" />}
        {node.label}
      </Link>
    </li>
  );
}

function Sections({ sections, isAdmin, pathname }: { sections: NavSection[]; isAdmin: boolean; pathname: string }) {
  return (
    <>
      {sections
        .filter((s) => !s.adminOnly || isAdmin)
        .map((section, i) => (
          <nav key={section.title ?? i} aria-label={section.title ?? "Main"} className="flex flex-col gap-px">
            {section.title && <span className="flex h-6 items-center px-2 text-xs text-subtle">{section.title}</span>}
            <ul className="flex flex-col gap-px">
              {section.items
                .filter((n) => !n.adminOnly || isAdmin)
                .map((node) => (
                  <TreeNode key={node.label} node={node} depth={0} pathname={pathname} />
                ))}
            </ul>
          </nav>
        ))}
    </>
  );
}

export function Sidebar({
  user,
  connection,
  mode,
}: {
  user: ShellUser;
  connection: ShellConnection;
  mode: "app" | "settings";
}) {
  const pathname = usePathname();
  const isAdmin = user.role === "admin";

  return (
    <aside className="flex w-full shrink-0 flex-col gap-4 border-separator p-2.5 md:sticky md:top-0 md:h-dvh md:w-[248px] md:overflow-y-auto md:border-r max-md:border-b">
      <div className="flex items-center gap-2 px-1.5 pt-0.5">
        <Link href="/dashboard" className="flex flex-1 items-center gap-2 text-[13px] font-semibold">
          <ForzaMark size={18} />
          Forza
        </Link>
        {mode === "app" && (
          <Link
            href="/coach"
            aria-label="New chat"
            className="grid size-[30px] place-items-center rounded-lg text-muted hover:bg-card hover:text-foreground"
          >
            <SquarePen className="size-[15px]" />
          </Link>
        )}
      </div>

      <Sections sections={mode === "app" ? appNav : settingsNav} isAdmin={isAdmin} pathname={pathname} />

      <div className="mt-auto flex flex-col gap-1 border-t border-separator pt-2.5">
        {mode === "app" && isAdmin && (
          <Link href="/admin/users" className={rowClass}>
            <Plus className="size-[15px]" />
            Invite people
          </Link>
        )}
        <ProfileMenu user={user} connection={connection} />
      </div>
    </aside>
  );
}
