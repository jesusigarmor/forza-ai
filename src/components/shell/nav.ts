/** Sidebar trees (Linear-style). One place to add routes as modules ship. */

export type NavIcon = "coach" | "suggestions" | "dashboard" | "data" | "plans" | "back";

export type NavNode = {
  label: string;
  href?: string;
  icon?: NavIcon;
  children?: NavNode[];
  adminOnly?: boolean;
  /** Path prefix that also marks this item active (e.g. every /data page) */
  match?: string;
};

export type NavSection = { title?: string; items: NavNode[]; adminOnly?: boolean };

export const appNav: NavSection[] = [
  {
    items: [
      { label: "Coach", href: "/coach", icon: "coach" },
      { label: "Suggestions", href: "/suggestions", icon: "suggestions" },
    ],
  },
  {
    title: "Workspace",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: "dashboard" },
      { label: "Data", href: "/data/activities", icon: "data", match: "/data" },
      { label: "Plans", icon: "plans", children: [{ label: "All plans", href: "/plans" }] },
    ],
  },
];

export const settingsNav: NavSection[] = [
  { items: [{ label: "Back to app", href: "/dashboard", icon: "back" }] },
  {
    title: "Account",
    items: [
      { label: "Profile", href: "/account/profile" },
      { label: "Security", href: "/account/security" },
    ],
  },
  {
    title: "Data",
    items: [
      { label: "Connectors", children: [{ label: "Garmin Connect", href: "/account/connectors" }] },
      { label: "Coach on Claude (MCP)", href: "/account/mcp" },
    ],
  },
  {
    title: "Admin",
    adminOnly: true,
    items: [
      { label: "Users & invite codes", href: "/admin/users" },
      { label: "Coach usage", href: "/admin/usage" },
    ],
  },
];

/** Placeholder pages for modules that arrive in later steps. */
export const upcoming: Record<string, { title: string; trail: string[]; step: string }> = {
  coach: { title: "Coach", trail: ["Coach"], step: "Chat + MCP" },
  suggestions: { title: "Suggestions", trail: ["Suggestions"], step: "Plans & workouts" },
  plans: { title: "Plans", trail: ["Plans"], step: "Plans & workouts" },
  "account/mcp": { title: "Coach on Claude (MCP)", trail: ["Settings", "Coach on Claude"], step: "Chat + MCP" },
  "admin/usage": { title: "Coach usage", trail: ["Admin", "Coach usage"], step: "Chat + MCP" },
};
