import type { UserRole } from "@/lib/auth/session";

export type NavGroup =
  | "overview"
  | "portal"
  | "academic"
  | "management"
  | "admin";

export type NavItem = {
  href: string;
  labelKey: string;
  icon: string;
  group: NavGroup;
  roles: UserRole[];
};

export const NAV_GROUP_ORDER: NavGroup[] = [
  "overview",
  "portal",
  "academic",
  "management",
  "admin",
];

const ALL_ROLES: UserRole[] = [
  "super_admin",
  "direction",
  "censeur",
  "secretariat",
  "enseignant",
  "eleve",
  "parent",
];

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    labelKey: "dashboard",
    icon: "dashboard",
    group: "overview",
    roles: ALL_ROLES,
  },
  {
    href: "/me/results",
    labelKey: "myResults",
    icon: "grades",
    group: "portal",
    roles: ["eleve", "parent"],
  },
  {
    href: "/me/timetable",
    labelKey: "myTimetable",
    icon: "timetable",
    group: "portal",
    roles: ["eleve", "parent"],
  },
  {
    href: "/me/attendance",
    labelKey: "myAttendance",
    icon: "discipline",
    group: "portal",
    roles: ["eleve", "parent"],
  },
  {
    href: "/me/notifications",
    labelKey: "myNotifications",
    icon: "notifications",
    group: "portal",
    roles: ["parent"],
  },
  {
    href: "/me/fees",
    labelKey: "myFees",
    icon: "fees",
    group: "portal",
    roles: ["eleve", "parent"],
  },
  {
    href: "/me/announcements",
    labelKey: "myAnnouncements",
    icon: "announcements",
    group: "portal",
    roles: ["eleve", "parent"],
  },
  {
    href: "/messages",
    labelKey: "messages",
    icon: "messages",
    group: "portal",
    roles: ["eleve", "parent"],
  },
  {
    href: "/students",
    labelKey: "students",
    icon: "students",
    group: "academic",
    roles: ["super_admin", "direction", "censeur", "secretariat", "enseignant"],
  },
  {
    href: "/classes",
    labelKey: "classes",
    icon: "classes",
    group: "academic",
    roles: ["super_admin", "direction", "secretariat", "enseignant", "censeur"],
  },
  {
    href: "/grades",
    labelKey: "grades",
    icon: "grades",
    group: "academic",
    roles: ["super_admin", "direction", "enseignant"],
  },
  {
    href: "/timetable",
    labelKey: "timetable",
    icon: "timetable",
    group: "academic",
    roles: [
      "super_admin",
      "direction",
      "censeur",
      "secretariat",
      "enseignant",
    ],
  },
  {
    href: "/discipline",
    labelKey: "discipline",
    icon: "discipline",
    group: "academic",
    roles: [
      "super_admin",
      "direction",
      "censeur",
      "secretariat",
      "enseignant",
    ],
  },
  {
    href: "/staff",
    labelKey: "staff",
    icon: "staff",
    group: "management",
    roles: ["super_admin", "direction"],
  },
  {
    href: "/fees",
    labelKey: "fees",
    icon: "fees",
    group: "management",
    roles: ["super_admin", "direction", "secretariat"],
  },
  {
    href: "/announcements",
    labelKey: "announcements",
    icon: "announcements",
    group: "management",
    roles: [
      "super_admin",
      "direction",
      "censeur",
      "secretariat",
      "enseignant",
    ],
  },
  {
    href: "/messages",
    labelKey: "messages",
    icon: "messages",
    group: "management",
    roles: [
      "super_admin",
      "direction",
      "censeur",
      "secretariat",
      "enseignant",
    ],
  },
  {
    href: "/stats",
    labelKey: "stats",
    icon: "stats",
    group: "management",
    roles: ["super_admin", "direction"],
  },
  {
    href: "/settings/establishment",
    labelKey: "settingsEstablishment",
    icon: "settingsEstablishment",
    group: "admin",
    roles: ["super_admin", "direction"],
  },
  {
    href: "/settings/users",
    labelKey: "settingsUsers",
    icon: "settingsUsers",
    group: "admin",
    roles: ["super_admin", "direction"],
  },
  {
    href: "/settings/import",
    labelKey: "settingsImport",
    icon: "settingsImport",
    group: "admin",
    roles: ["super_admin", "direction"],
  },
  {
    href: "/settings/audit",
    labelKey: "settingsAudit",
    icon: "settingsAudit",
    group: "admin",
    roles: ["super_admin", "direction"],
  },
];
