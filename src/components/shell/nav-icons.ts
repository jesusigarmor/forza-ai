import {
  ArrowLeft,
  Bell,
  CalendarDays,
  ChartColumn,
  CircleUser,
  LayoutGrid,
  Lock,
  type LucideIcon,
  MessageCircle,
  Plug,
  Shield,
  Sparkles,
  Table2,
  User,
  Users,
  Watch,
} from "lucide-react";
import type { NavIcon } from "./nav";

/** One icon per nav item, shared by the sidebar and the profile menu. */
export const NAV_ICONS: Record<NavIcon, LucideIcon> = {
  coach: MessageCircle,
  suggestions: Bell,
  dashboard: LayoutGrid,
  data: Table2,
  plans: CalendarDays,
  back: ArrowLeft,
  account: CircleUser,
  profile: User,
  security: Lock,
  connectors: Plug,
  garmin: Watch,
  mcp: Sparkles,
  admin: Shield,
  users: Users,
  usage: ChartColumn,
};
