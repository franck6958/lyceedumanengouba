import "server-only";
import { prisma } from "@/lib/prisma";

export async function computeStudentBalance(
  studentId: string,
  schoolYearId: string
) {
  const enrollment = await prisma.enrollment.findFirst({
    where: { studentId, schoolYearId },
  });

  const [schedules, payments] = await Promise.all([
    prisma.feeSchedule.findMany({
      where: {
        schoolYearId,
        OR: [{ classId: null }, { classId: enrollment?.classId }],
      },
    }),
    prisma.payment.findMany({
      where: { studentId, schoolYearId },
      orderBy: { paidAt: "desc" },
    }),
  ]);

  const totalDue = schedules.reduce((sum, s) => sum + s.amount, 0);
  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);

  return {
    totalDue,
    totalPaid,
    balance: totalDue - totalPaid,
    schedules,
    payments,
  };
}

/**
 * Fee totals for many students at once, with the same rules as
 * computeStudentBalance but a fixed number of queries.
 */
export async function computeStudentBalances(
  studentIds: string[],
  schoolYearId: string
) {
  const [enrollments, schedules, payments] = await Promise.all([
    prisma.enrollment.findMany({
      where: { schoolYearId },
      select: { studentId: true, classId: true },
    }),
    prisma.feeSchedule.findMany({
      where: { schoolYearId },
      select: { classId: true, amount: true },
    }),
    prisma.payment.groupBy({
      by: ["studentId"],
      where: { schoolYearId },
      _sum: { amount: true },
    }),
  ]);

  const classByStudent = new Map(
    enrollments.map((e) => [e.studentId, e.classId])
  );
  const paidByStudent = new Map(
    payments.map((p) => [p.studentId, p._sum.amount ?? 0])
  );
  let commonDue = 0;
  const dueByClass = new Map<string, number>();
  for (const s of schedules) {
    if (s.classId === null) commonDue += s.amount;
    else dueByClass.set(s.classId, (dueByClass.get(s.classId) ?? 0) + s.amount);
  }

  return new Map(
    studentIds.map((id) => {
      const classId = classByStudent.get(id);
      const totalDue =
        commonDue + (classId ? (dueByClass.get(classId) ?? 0) : 0);
      const totalPaid = paidByStudent.get(id) ?? 0;
      return [id, { totalDue, totalPaid, balance: totalDue - totalPaid }];
    })
  );
}

export type InstallmentRow = {
  id: string;
  label: string;
  amount: number;
  dueDate: Date;
  covered: boolean;
  overdue: boolean;
};

/**
 * Installments (échéancier) for a student, each marked covered/overdue by
 * comparing the cumulative amount due to the student's total payments.
 */
export async function getStudentInstallments(
  studentId: string,
  schoolYearId: string
) {
  const [installments, paid] = await Promise.all([
    prisma.feeInstallment.findMany({
      where: { studentId, schoolYearId },
      orderBy: { dueDate: "asc" },
    }),
    prisma.payment.aggregate({
      where: { studentId, schoolYearId },
      _sum: { amount: true },
    }),
  ]);

  const totalPaid = paid._sum.amount ?? 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let cumulative = 0;
  let overdueAmount = 0;
  const rows: InstallmentRow[] = installments.map((inst) => {
    cumulative += inst.amount;
    const covered = totalPaid >= cumulative;
    const overdue = !covered && new Date(inst.dueDate) < today;
    if (overdue) {
      overdueAmount += Math.max(
        0,
        Math.min(inst.amount, cumulative - totalPaid)
      );
    }
    return {
      id: inst.id,
      label: inst.label,
      amount: inst.amount,
      dueDate: inst.dueDate,
      covered,
      overdue,
    };
  });

  return { rows, totalPaid, overdueAmount };
}
