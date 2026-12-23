import "server-only";
import { prisma } from "@/lib/prisma";
import type { SessionProfile } from "@/lib/auth/session";
import type { Prisma } from "@/lib/generated/prisma/client";

/**
 * Classes whose roll call this account may take. Teachers are limited to the
 * classes they are assigned to, which is also what links them to parents:
 * assignment → class → active enrolments → guardians. Nothing is stored, so
 * the link follows every change of assignment, enrolment or guardian.
 */
export function rollCallClassFilter(
  profile: SessionProfile
): Prisma.ClassWhereInput {
  return {
    establishmentId: profile.establishmentId,
    ...(profile.role === "enseignant"
      ? { staffAssignments: { some: { staffId: profile.staffId ?? "" } } }
      : {}),
  };
}

export function findRollCallClass(profile: SessionProfile, classId: string) {
  return prisma.class.findFirst({
    where: { ...rollCallClassFilter(profile), id: classId },
  });
}

/** Today's date (YYYY-MM-DD) at the school. */
export function schoolToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Douala",
  }).format(new Date());
}
