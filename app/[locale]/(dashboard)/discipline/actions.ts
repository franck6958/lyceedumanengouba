"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActionProfile } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { findRollCallClass, schoolToday } from "@/lib/attendance";
import {
  notifyStudentGuardians,
  absenceTemplate,
  presenceTemplate,
  type NotificationLocale,
} from "@/lib/notifications";
import {
  absencesBatchSchema,
  sanctionSchema,
  type AbsenceEntryValues,
  type AbsencesBatchValues,
  type SanctionValues,
} from "@/lib/validation/discipline";

type Change = { entry: AbsenceEntryValues; wasAbsent: boolean };

export async function saveAbsences(values: AbsencesBatchValues) {
  const profile = await requireActionProfile(
    "super_admin",
    "direction",
    "censeur",
    "secretariat",
    "enseignant"
  );
  const parsed = absencesBatchSchema.safeParse(values);
  if (!parsed.success) return { error: "invalid" as const };

  const { class_id: classId, date: dateText, entries } = parsed.data;
  const date = new Date(dateText);

  const klass = await findRollCallClass(profile, classId);
  if (!klass) return { error: "Vous n'êtes pas affecté à cette classe." };

  const [enrollments, teacher] = await Promise.all([
    prisma.enrollment.findMany({
      where: { classId, status: "active" },
      select: {
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            guardians: {
              select: {
                guardianId: true,
                guardian: {
                  select: { userLink: { select: { preferredLocale: true } } },
                },
              },
            },
          },
        },
      },
    }),
    profile.staffId
      ? prisma.staff.findUnique({
          where: { id: profile.staffId },
          select: { firstName: true, lastName: true },
        })
      : null,
  ]);
  const students = new Map(enrollments.map((e) => [e.student.id, e.student]));
  if (
    entries.some((e) => !students.has(e.student_id)) ||
    new Set(entries.map((e) => e.student_id)).size !== entries.length
  ) {
    return { error: "La liste des élèves a changé. Rechargez la page." };
  }

  const isToday = dateText === schoolToday();
  const content = (change: Change, locale: NotificationLocale) => {
    const student = students.get(change.entry.student_id)!;
    const context = {
      studentName: `${student.lastName} ${student.firstName}`,
      className: klass.name,
      teacherName: teacher && `${teacher.lastName} ${teacher.firstName}`,
      date: dateText,
    };
    return change.entry.absent
      ? absenceTemplate(locale, {
          ...context,
          justified: change.entry.justified,
        })
      : presenceTemplate(locale, { ...context, corrected: change.wasAbsent });
  };

  let toNotify: Change[] = [];
  const reachedGuardians = new Set<string>();
  try {
    await prisma.$transaction(
      async (tx) => {
        // Serialise saves of the same class, so that two people saving at once
        // cannot both see the old state and notify parents twice.
        await tx.$queryRaw`SELECT "id" FROM "Class" WHERE "id" = ${classId} FOR UPDATE`;

        const scope = {
          date,
          studentId: { in: entries.map((e) => e.student_id) },
        };
        const [records, absences] = await Promise.all([
          tx.attendanceRecord.findMany({ where: scope }),
          tx.absence.findMany({ where: scope }),
        ]);
        const recordOf = new Map(records.map((r) => [r.studentId, r]));
        const absenceOf = new Map(absences.map((a) => [a.studentId, a]));

        const changed = entries.filter((e) => {
          const absence = absenceOf.get(e.student_id);
          return (
            recordOf.get(e.student_id)?.present !== !e.absent ||
            !!absence !== e.absent ||
            (absence &&
              (absence.justified !== e.justified ||
                absence.justification !== (e.justification || null)))
          );
        });
        if (changed.length === 0) return;

        const changedScope = {
          date,
          studentId: { in: changed.map((e) => e.student_id) },
        };
        await tx.absence.deleteMany({ where: changedScope });
        await tx.attendanceRecord.deleteMany({ where: changedScope });
        await tx.absence.createMany({
          data: changed
            .filter((e) => e.absent)
            .map((e) => ({
              studentId: e.student_id,
              classId,
              date,
              justified: e.justified,
              justification: e.justification || null,
              recordedById: profile.staffId,
            })),
        });
        await tx.attendanceRecord.createMany({
          data: changed.map((e) => ({
            studentId: e.student_id,
            classId,
            date,
            present: !e.absent,
            recordedById: profile.staffId,
          })),
        });

        // Parents hear about a new absence, a change of its justification, a
        // corrected absence, and today's presences — not about presences
        // entered later for a past day, nor about an unchanged roll call.
        toNotify = changed
          .map((entry) => ({
            entry,
            wasAbsent: absenceOf.has(entry.student_id),
          }))
          .filter(({ entry, wasAbsent }) =>
            entry.absent
              ? !wasAbsent ||
                absenceOf.get(entry.student_id)!.justified !== entry.justified
              : wasAbsent || isToday
          );

        const sentAt = new Date();
        await tx.notification.createMany({
          data: toNotify.flatMap((change) =>
            students
              .get(change.entry.student_id)!
              .guardians.map(({ guardianId, guardian }) => {
                if (guardian.userLink) reachedGuardians.add(guardianId);
                const { subject, body } = content(
                  change,
                  guardian.userLink?.preferredLocale === "en" ? "en" : "fr"
                );
                return {
                  establishmentId: profile.establishmentId,
                  event: change.entry.absent
                    ? ("absence_recorded" as const)
                    : ("presence_recorded" as const),
                  channel: "app" as const,
                  guardianId,
                  studentId: change.entry.student_id,
                  subject,
                  body,
                  status: "sent" as const,
                  sentAt,
                };
              })
          ),
        });
      },
      { timeout: 15_000 }
    );
  } catch (error) {
    return { error: error instanceof Error ? error.message : "unknown" };
  }

  await logAudit(profile, "update", "absences", classId, { date: dateText });

  // Push, e-mail and SMS go out once the teacher has their answer. A plain
  // "present" only uses push: one e-mail or SMS per pupil per day would be
  // costly and would exhaust the quotas absences depend on.
  after(() =>
    Promise.all(
      toNotify.map((change) =>
        notifyStudentGuardians(
          profile.establishmentId,
          change.entry.student_id,
          change.entry.absent ? "absence_recorded" : "presence_recorded",
          (locale) => content(change, locale),
          { pushOnly: !change.entry.absent && !change.wasAbsent }
        )
      )
    )
  );

  revalidatePath("/", "layout");
  return { success: true as const, notifiedParents: reachedGuardians.size };
}

export async function createSanction(values: SanctionValues) {
  const profile = await requireActionProfile(
    "super_admin",
    "direction",
    "censeur"
  );
  const parsed = sanctionSchema.safeParse(values);
  if (!parsed.success) return { error: "invalid" as const };

  let sanctionId: string;
  try {
    const sanction = await prisma.sanction.create({
      data: {
        studentId: parsed.data.student_id,
        type: parsed.data.type,
        reason: parsed.data.reason,
        date: new Date(parsed.data.date),
        decidedById: profile.staffId,
      },
    });
    sanctionId = sanction.id;
  } catch (error) {
    return { error: error instanceof Error ? error.message : "unknown" };
  }

  await logAudit(profile, "create", "sanction", sanctionId);
  revalidatePath("/", "layout");
  return { success: true as const };
}
