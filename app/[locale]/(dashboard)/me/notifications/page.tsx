import { getLocale, getTranslations } from "next-intl/server";
import { Bell, CircleCheck, CircleX } from "lucide-react";
import { Card } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/session";
import { getInbox } from "@/lib/notifications/inbox";
import { cn } from "@/lib/utils";
import { MarkRead } from "./mark-read";

/** Greeting and signature suit an e-mail; the list only shows the message. */
function mainText(body: string): string {
  const paragraphs = body.split("\n\n");
  return paragraphs.length > 2 ? paragraphs.slice(1, -1).join("\n\n") : body;
}

export default async function NotificationsPage() {
  const profile = await requireRole("parent");
  const [t, locale, items] = await Promise.all([
    getTranslations("notifications"),
    getLocale(),
    getInbox(profile),
  ]);
  const format = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Douala",
  });

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      {items.length === 0 ? (
        <Card className="items-center gap-3 px-6 py-12 text-center text-sm text-muted-foreground">
          <Bell className="size-8 opacity-40" />
          {t("empty")}
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((n) => {
            const absent = n.event === "absence_recorded";
            const Icon = absent ? CircleX : CircleCheck;
            return (
              <li
                key={n.id}
                className={cn(
                  "flex gap-4 rounded-2xl border bg-card p-4 shadow-sm",
                  !n.readAt && "border-primary/65"
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-2xl",
                    absent ? "bg-destructive/10 text-destructive" : "chip-mint"
                  )}
                >
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">
                    {n.subject}
                    {!n.readAt && (
                      <span className="ml-2 inline-block rounded-full bg-brand-soft px-2 py-0.5 align-middle text-xs font-semibold text-brand-ink">
                        {t("new")}
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">
                    {mainText(n.body)}
                  </p>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {format.format(n.createdAt)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {items.some((n) => !n.readAt) && (
        <MarkRead upTo={items[0].createdAt.toISOString()} />
      )}
    </div>
  );
}
