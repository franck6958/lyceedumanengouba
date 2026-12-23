import { getTranslations } from "next-intl/server";
import { DashboardShell, type ShellNavItem } from "@/components/dashboard-shell";
import { NotificationBell } from "@/components/notification-bell";
import { ConfirmProvider } from "@/components/ui/confirm-dialog";
import { requireSession } from "@/lib/auth/session";
import { NAV_ITEMS } from "@/lib/nav";
import { getUnreadNotifications } from "@/lib/notifications/inbox";

function initialsFromEmail(email: string | null): string {
  const local = (email ?? "").split("@")[0] ?? "";
  const parts = local.split(/[.\-_+]/).filter(Boolean);
  const letters =
    parts.length >= 2
      ? parts[0][0] + parts[1][0]
      : local.slice(0, 2) || "?";
  return letters.toUpperCase();
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireSession();
  const t = await getTranslations();

  const items: ShellNavItem[] = NAV_ITEMS.filter((item) =>
    item.roles.includes(profile.role)
  ).map(({ href, labelKey, icon, group }) => ({ href, labelKey, icon, group }));

  return (
    <DashboardShell
      brand={{ name: t("app.name"), tagline: t("app.tagline") }}
      user={{
        email: profile.email ?? "—",
        roleKey: profile.role,
        initials: initialsFromEmail(profile.email),
      }}
      items={items}
      headerAction={
        profile.role === "parent" && (
          <NotificationBell initial={await getUnreadNotifications(profile)} />
        )
      }
    >
      <ConfirmProvider>{children}</ConfirmProvider>
    </DashboardShell>
  );
}
