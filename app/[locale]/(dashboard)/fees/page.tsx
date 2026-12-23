import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { requireRole, ADMIN_ROLES } from "@/lib/auth/session";
import { computeStudentBalances } from "@/lib/fees";
import { FeeScheduleManager } from "./fee-schedule-manager";
import { StudentBalances } from "./student-balances";

export default async function FeesPage() {
  const profile = await requireRole(
    "super_admin",
    "direction",
    "secretariat"
  );

  const currentYear = await prisma.schoolYear.findFirst({
    where: { establishmentId: profile.establishmentId, isCurrent: true },
  });

  if (!currentYear) {
    return (
      <Card>
        <CardContent className="pt-6 text-sm text-muted-foreground">
          Définissez une année scolaire courante dans Administration &gt;
          Établissement.
        </CardContent>
      </Card>
    );
  }

  const [classes, schedules, students] = await Promise.all([
    prisma.class.findMany({
      where: { schoolYearId: currentYear.id },
      orderBy: { name: "asc" },
    }),
    prisma.feeSchedule.findMany({
      where: { schoolYearId: currentYear.id },
      orderBy: { category: "asc" },
    }),
    prisma.student.findMany({
      where: { establishmentId: profile.establishmentId },
      select: { id: true, firstName: true, lastName: true },
      orderBy: { lastName: "asc" },
    }),
  ]);

  const balanceByStudent = await computeStudentBalances(
    students.map((s) => s.id),
    currentYear.id
  );
  const balances = students.map((s) => ({
    id: s.id,
    name: `${s.lastName} ${s.firstName}`,
    ...balanceByStudent.get(s.id)!,
  }));

  return (
    <div className="flex flex-col gap-6">
      {ADMIN_ROLES.includes(profile.role) && (
        <Card>
          <CardHeader>
            <CardTitle>Scolarité & Paiements</CardTitle>
          </CardHeader>
          <CardContent>
            <FeeScheduleManager
              schedules={schedules}
              classes={classes}
              schoolYearId={currentYear.id}
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Situation des élèves</CardTitle>
        </CardHeader>
        <CardContent>
          <StudentBalances rows={balances} />
        </CardContent>
      </Card>
    </div>
  );
}
