"use client";

import { ChevronsUpDown, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";

export type ShellUser = { name: string; email: string; image?: string | null; role?: string | null };

export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "?"
  );
}

export function Avatar({ user, size = 22 }: { user: ShellUser; size?: number }) {
  if (user.image) {
    return (
      // biome-ignore lint/performance/noImgElement: tiny remote avatar (Google), not worth next/image config
      <img src={user.image} alt="" width={size} height={size} className="rounded-full" referrerPolicy="no-referrer" />
    );
  }
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-border-strong font-semibold"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden="true"
    >
      {initials(user.name)}
    </span>
  );
}

const itemClass = "flex h-[30px] items-center gap-2 rounded-lg px-2.5 text-[13px] text-[#d4d4d4] hover:bg-border";
const childClass = cn(itemClass, "pl-[34px] text-muted");

type MenuLink = { label: string; href: string };

/** Collapsible group, like the sidebar tree. Opens by default when it contains the current page. */
function MenuGroup({ label, links, onNavigate }: { label: string; links: MenuLink[]; onNavigate: () => void }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(() => links.some((l) => l.href === pathname));
  return (
    <div className="flex flex-col gap-px">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(itemClass, "w-full", open && "text-foreground")}
      >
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
        {label}
      </button>
      {open &&
        links.map((link) => (
          <Link
            key={link.href}
            role="menuitem"
            href={link.href}
            onClick={onNavigate}
            aria-current={link.href === pathname ? "page" : undefined}
            className={cn(childClass, link.href === pathname && "bg-inner text-foreground")}
          >
            {link.label}
          </Link>
        ))}
    </div>
  );
}

export type ShellConnection = { label: string; tone: "success" | "warning" | "danger" | "neutral" | "info" };

const toneDot: Record<ShellConnection["tone"], string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  neutral: "bg-subtle",
  info: "bg-info",
};

const MENU_GAP = 6;

/**
 * Profile card at the bottom of the sidebar: name + data-source status.
 * Its menu opens upward from the card, exactly as wide as the card, so it never
 * spills out of the sidebar. It's rendered in a portal so the scrolling sidebar
 * can't clip it.
 */
export function ProfileMenu({ user, connection }: { user: ShellUser; connection: ShellConnection }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ bottom: number; left: number; width: number }>();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const place = useCallback(() => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPosition({ bottom: window.innerHeight - rect.top + MENU_GAP, left: rect.left, width: rect.width });
  }, []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!buttonRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, place]);

  async function signOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  const close = () => setOpen(false);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex w-full min-w-0 items-center gap-2.5 rounded-xl px-2 py-2 text-left hover:bg-card",
          open && "bg-hover",
        )}
      >
        <Avatar user={user} size={30} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[13px] font-semibold">{user.name}</span>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
            <span className={cn("size-[7px] shrink-0 rounded-full", toneDot[connection.tone])} aria-hidden="true" />
            <span className="truncate">{connection.label}</span>
          </span>
        </span>
        <ChevronsUpDown className="size-[15px] shrink-0 text-subtle" />
      </button>

      {open &&
        position &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ bottom: position.bottom, left: position.left, width: Math.max(position.width, 224) }}
            className="fixed z-50 flex max-h-[calc(100dvh-16px)] flex-col gap-px overflow-y-auto rounded-[14px] border border-border-strong bg-card p-1.5 shadow-[0_-12px_40px_rgba(0,0,0,.55)]"
          >
            <div className="flex min-w-0 flex-col px-2.5 pt-1.5 pb-1">
              <span className="truncate text-xs text-muted">{user.email}</span>
            </div>
            <div className="my-1 h-px bg-border" />
            <MenuGroup
              label="Account"
              onNavigate={close}
              links={[
                { label: "Profile", href: "/account/profile" },
                { label: "Security", href: "/account/security" },
              ]}
            />
            <MenuGroup
              label="Connectors"
              onNavigate={close}
              links={[
                { label: "Garmin Connect", href: "/account/connectors" },
                { label: "Coach on Claude (MCP)", href: "/account/mcp" },
              ]}
            />
            {user.role === "admin" && (
              <MenuGroup
                label="Admin"
                onNavigate={close}
                links={[
                  { label: "Users & invite codes", href: "/admin/users" },
                  { label: "Coach usage", href: "/admin/usage" },
                ]}
              />
            )}
            <div className="my-1 h-px bg-border" />
            <button type="button" role="menuitem" onClick={signOut} className={cn(itemClass, "w-full")}>
              <LogOut className="size-[15px]" />
              Sign out
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
