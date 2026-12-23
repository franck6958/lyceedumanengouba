"use server";

import { requireActionProfile } from "@/lib/auth/session";
import { markInboxRead } from "@/lib/notifications/inbox";

export async function markNotificationsRead(upTo: string) {
  const profile = await requireActionProfile("parent");
  const date = new Date(upTo);
  if (Number.isNaN(date.getTime())) return;
  await markInboxRead(profile, date);
}
