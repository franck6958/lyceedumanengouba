import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { rollCallClassFilter } from "@/lib/attendance";
import { AttendancePicker } from "./attendance-picker";

export default async function DisciplinePage() {
  const profile = await requireRole(
    "super_admin",
    "direction",
    "censeur",
    "secretariat",
    "enseignant"
  );

  const currentYear = await prisma.schoolYear.findFirst({
    where: { establishmentId: profile.establishmentId, isCurrent: true },
  });

  const classes = currentYear
    ? await prisma.class.findMany({
        where: { ...rollCallClassFilter(profile), schoolYearId: currentYear.id },
        orderBy: { name: "asc" },
      })
    : [];

  const recentSanctions = await prisma.sanction.findMany({
    where: { student: { establishmentId: profile.establishmentId } },
    include: { student: true },
    orderBy: { date: "desc" },
    take: 20,
  });

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Appel</CardTitle>
        </CardHeader>
        <CardContent>
          {profile.role === "enseignant" && classes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aucune classe ne vous est affectée pour cette année.
              L&apos;administration peut vous en attribuer une depuis votre
              fiche du personnel.
            </p>
          ) : (
            <AttendancePicker classes={classes} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Sanctions récentes</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Élève</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Motif</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentSanctions.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="text-center text-muted-foreground"
                  >
                    Aucune sanction.
                  </TableCell>
                </TableRow>
              )}
              {recentSanctions.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">
                    {s.student.lastName} {s.student.firstName}
                  </TableCell>
                  <TableCell>{s.type}</TableCell>
                  <TableCell>{s.reason}</TableCell>
                  <TableCell>{formatDate(s.date)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
