"use client";

import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export const NOTIFICATIONS_READ_EVENT = "notifications:read";

const POLL_MS = 30_000;

type Unread = {
  count: number;
  latest: { id: string; subject: string } | null;
};

/** Parents' bell: unread count, refreshed while the app is on screen. */
export function NotificationBell({ initial }: { initial: Unread }) {
  const t = useTranslations("notifications");
  const [count, setCount] = useState(initial.count);
  const latestId = useRef(initial.latest?.id ?? null);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/notifications/unread");
        if (!response.ok || !active) return;
        const next: Unread = await response.json();
        if (!active) return;
        setCount(next.count);
        if (next.latest && next.latest.id !== latestId.current) {
          latestId.current = next.latest.id;
          toast.info(next.latest.subject);
        }
      } catch {
        // Offline: try again at the next tick.
      }
    };
    const timer = setInterval(refresh, POLL_MS);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener(NOTIFICATIONS_READ_EVENT, refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener(NOTIFICATIONS_READ_EVENT, refresh);
    };
  }, []);

  const label = count > 0 ? t("unread", { count }) : t("title");
  return (
    <Button
      asChild
      variant="ghost"
      size="icon"
      className="border bg-card text-brand-ink hover:bg-brand-soft"
    >
      <Link href="/me/notifications" aria-label={label} title={label}>
        <Bell className="size-[1.15rem]" />
        {count > 0 && (
          <span
            aria-hidden
            className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#d6264a] px-1 text-[0.65rem] font-bold text-white"
          >
            {count > 99 ? "99+" : count}
          </span>
        )}
      </Link>
    </Button>
  );
}
