import "server-only";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "./email";
import { sendSms } from "./sms";
import { sendPush } from "./push";
import type { NotificationLocale, NotificationContent } from "./templates";
import type { NotificationEvent } from "@/lib/generated/prisma/client";

/** Best-effort web-push to every device a guardian's user account has registered. */
async function pushToGuardian(
  guardianId: string,
  content: NotificationContent
): Promise<void> {
  try {
    const user = await prisma.user.findFirst({
      where: { guardianId },
      select: { id: true },
    });
    if (!user) return;
    const subs = await prisma.pushSubscription.findMany({
      where: { userId: user.id },
    });
    await Promise.all(
      subs.map(async (s) => {
        const res = await sendPush(
          { endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth },
          { title: content.subject, body: content.body }
        );
        if (!res.ok && res.gone) {
          await prisma.pushSubscription
            .delete({ where: { id: s.id } })
            .catch(() => {});
        }
      })
    );
  } catch (error) {
    console.error("push_notification_failed", error);
  }
}

async function resolveGuardianLocale(
  guardianId: string
): Promise<NotificationLocale> {
  const user = await prisma.user.findFirst({
    where: { guardianId },
    select: { preferredLocale: true },
  });
  return user?.preferredLocale === "en" ? "en" : "fr";
}

async function dispatchOne(params: {
  establishmentId: string;
  event: NotificationEvent;
  studentId?: string | null;
  guardianId?: string | null;
  channel: "email" | "sms";
  to: string;
  content: NotificationContent;
}) {
  try {
    const record = await prisma.notification.create({
      data: {
        establishmentId: params.establishmentId,
        event: params.event,
        channel: params.channel,
        studentId: params.studentId ?? null,
        guardianId: params.guardianId ?? null,
        recipientEmail: params.channel === "email" ? params.to : null,
        recipientPhone: params.channel === "sms" ? params.to : null,
        subject: params.content.subject,
        body: params.content.body,
      },
    });

    const result =
      params.channel === "email"
        ? await sendEmail({
            to: params.to,
            subject: params.content.subject,
            body: params.content.body,
          })
        : await sendSms({ to: params.to, body: params.content.body });

    await prisma.notification.update({
      where: { id: record.id },
      data: result.ok
        ? { status: "sent", sentAt: new Date() }
        : { status: "failed", error: result.error.slice(0, 500) },
    });
  } catch (error) {
    // Notification delivery must never break the caller's mutation.
    console.error("notification_dispatch_failed", error);
  }
}

/**
 * Sends a notification to every guardian linked to any of the given
 * students (deduplicated — a guardian with several children in scope is
 * notified once per available channel), on every channel they have contact
 * info for (email and/or SMS).
 */
export async function notifyGuardiansOfStudents(
  establishmentId: string,
  studentIds: string[],
  event: NotificationEvent,
  build: (locale: NotificationLocale) => NotificationContent,
  studentId?: string | null,
  options: { pushOnly?: boolean } = {}
): Promise<void> {
  if (studentIds.length === 0) return;

  const links = await prisma.studentGuardian.findMany({
    where: { studentId: { in: studentIds } },
    include: { guardian: true },
  });

  const guardians = new Map(links.map((l) => [l.guardianId, l.guardian]));

  await Promise.all(
    Array.from(guardians.entries()).map(async ([guardianId, guardian]) => {
      const locale = await resolveGuardianLocale(guardianId);
      const content = build(locale);
      const tasks: Promise<void>[] = [pushToGuardian(guardianId, content)];
      if (guardian.email && !options.pushOnly) {
        tasks.push(
          dispatchOne({
            establishmentId,
            event,
            studentId,
            guardianId,
            channel: "email",
            to: guardian.email,
            content,
          })
        );
      }
      if (guardian.phone && !options.pushOnly) {
        tasks.push(
          dispatchOne({
            establishmentId,
            event,
            studentId,
            guardianId,
            channel: "sms",
            to: guardian.phone,
            content,
          })
        );
      }
      await Promise.all(tasks);
    })
  );
}

/** Convenience wrapper for a single student. */
export async function notifyStudentGuardians(
  establishmentId: string,
  studentId: string,
  event: NotificationEvent,
  build: (locale: NotificationLocale) => NotificationContent,
  options: { pushOnly?: boolean } = {}
): Promise<void> {
  await notifyGuardiansOfStudents(
    establishmentId,
    [studentId],
    event,
    build,
    studentId,
    options
  );
}
