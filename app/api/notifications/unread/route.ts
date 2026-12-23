import { getSessionProfile } from "@/lib/auth/session";
import { getUnreadNotifications } from "@/lib/notifications/inbox";

/** Polled by the parents' notification bell. */
export async function GET() {
  const profile = await getSessionProfile();
  if (!profile) return Response.json({ error: "unauthenticated" }, { status: 401 });
  return Response.json(await getUnreadNotifications(profile), {
    headers: { "Cache-Control": "no-store" },
  });
}
