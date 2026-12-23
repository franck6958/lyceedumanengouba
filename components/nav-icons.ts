import {
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  type LucideIcon,
  Megaphone,
  MessagesSquare,
  ScrollText,
  ShieldCheck,
  Upload,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";

/** Maps a nav item's `icon` key to its Lucide component. */
export const NAV_ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  students: GraduationCap,
  classes: BookOpen,
  grades: ClipboardList,
  timetable: CalendarDays,
  discipline: ShieldCheck,
  staff: Users,
  fees: Wallet,
  announcements: Megaphone,
  messages: MessagesSquare,
  notifications: Bell,
  stats: BarChart3,
  settingsEstablishment: Building2,
  settingsUsers: UserCog,
  settingsImport: Upload,
  settingsAudit: ScrollText,
};

export function navIcon(key: string): LucideIcon {
  return NAV_ICONS[key] ?? LayoutDashboard;
}
