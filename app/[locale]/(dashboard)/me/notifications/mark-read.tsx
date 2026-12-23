"use client";

import { useEffect } from "react";
import { NOTIFICATIONS_READ_EVENT } from "@/components/notification-bell";
import { markNotificationsRead } from "./actions";

/** Marks the listed notifications as read once the parent has opened the page. */
export function MarkRead({ upTo }: { upTo: string }) {
  useEffect(() => {
    markNotificationsRead(upTo)
      .then(() => window.dispatchEvent(new Event(NOTIFICATIONS_READ_EVENT)))
      .catch(() => {});
  }, [upTo]);
  return null;
}
