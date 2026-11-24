/** Sidebar trees (Linear-style). One place to add routes as modules ship. */

export type NavIcon = "coach" | "suggestions" | "dashboard" | "data" | "plans" | "back";

export type NavNode = {
  label: string;
  href?: string;
  icon?: NavIcon;
  children?: NavNode[];
  adminOnly?: boolean;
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
      {
        label: "Dashboard",
        icon: "dashboard",
        children: [
          { label: "Overview", href: "/dashboard" },
          { label: "Training", href: "/dashboard/training" },
          { label: "Health", href: "/dashboard/health" },
        ],
      },
      {
        label: "Data",
        icon: "data",
        children: [
          { label: "Activities", href: "/data/activities" },
          {
            label: "Wellness",
            children: [
              { label: "Daily summary", href: "/data/wellness/daily" },
              { label: "Sleep", href: "/data/wellness/sleep" },
              { label: "HRV & VO2 max", href: "/data/wellness/hrv" },
            ],
          },
          { label: "Workouts", href: "/data/workouts" },
          { label: "Sync history", href: "/data/sync-history" },
        ],
      },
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
  "dashboard/training": { title: "Training", trail: ["Dashboard", "Training"], step: "Dashboard" },
  "dashboard/health": { title: "Health", trail: ["Dashboard", "Health"], step: "Dashboard" },
  "data/activities": { title: "Activities", trail: ["Data", "Activities"], step: "Tables" },
  "data/wellness/daily": { title: "Daily summary", trail: ["Data", "Wellness", "Daily summary"], step: "Tables" },
  "data/wellness/sleep": { title: "Sleep", trail: ["Data", "Wellness", "Sleep"], step: "Tables" },
  "data/wellness/hrv": { title: "HRV & VO2 max", trail: ["Data", "Wellness", "HRV & VO2 max"], step: "Tables" },
  "data/workouts": { title: "Workouts", trail: ["Data", "Workouts"], step: "Plans & workouts" },
  "data/sync-history": { title: "Sync history", trail: ["Data", "Sync history"], step: "Connectors + Sync" },
  plans: { title: "Plans", trail: ["Plans"], step: "Plans & workouts" },
  "account/mcp": { title: "Coach on Claude (MCP)", trail: ["Settings", "Coach on Claude"], step: "Chat + MCP" },
  "admin/usage": { title: "Coach usage", trail: ["Admin", "Coach usage"], step: "Chat + MCP" },
};
