"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { saveAbsences } from "../../actions";

type StudentRow = {
  id: string;
  name: string;
  absent: boolean;
  justified: boolean;
  justification: string;
  parents: { id: string; name: string; hasAccount: boolean }[];
};

export function AttendanceGrid({
  classId,
  date,
  initialStudents,
}: {
  classId: string;
  date: string;
  initialStudents: StudentRow[];
}) {
  const [students, setStudents] = useState(initialStudents);
  const [isPending, startTransition] = useTransition();

  const update = (id: string, patch: Partial<StudentRow>) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
    );
  };

  const handleSave = () => {
    startTransition(async () => {
      const result = await saveAbsences({
        class_id: classId,
        date,
        entries: students.map((s) => ({
          student_id: s.id,
          absent: s.absent,
          justified: s.justified,
          justification: s.justification || undefined,
        })),
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      const n = result.notifiedParents;
      toast.success(
        n === 0
          ? "Appel enregistré. Aucun nouveau parent à prévenir."
          : `Appel enregistré. ${n} ${n > 1 ? "parents prévenus" : "parent prévenu"}.`
      );
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Élève</TableHead>
            <TableHead>Parents</TableHead>
            <TableHead className="w-24">Absent</TableHead>
            <TableHead className="w-24">Justifié</TableHead>
            <TableHead>Justification</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {students.length === 0 && (
            <TableRow>
              <TableCell colSpan={5} className="text-center text-muted-foreground">
                Aucun élève inscrit dans cette classe.
              </TableCell>
            </TableRow>
          )}
          {students.map((s) => (
            <TableRow key={s.id}>
              <TableCell className="font-medium">{s.name}</TableCell>
              <TableCell className="text-xs">
                {s.parents.length === 0 ? (
                  <span className="text-destructive">Aucun parent lié</span>
                ) : (
                  s.parents.map((p) => (
                    <p key={p.id}>
                      {p.name}
                      {!p.hasAccount && (
                        <span className="text-muted-foreground">
                          {" "}
                          (sans compte)
                        </span>
                      )}
                    </p>
                  ))
                )}
              </TableCell>
              <TableCell>
                <Checkbox
                  checked={s.absent}
                  onCheckedChange={(checked) =>
                    update(s.id, { absent: checked === true })
                  }
                />
              </TableCell>
              <TableCell>
                <Checkbox
                  checked={s.justified}
                  disabled={!s.absent}
                  onCheckedChange={(checked) =>
                    update(s.id, { justified: checked === true })
                  }
                />
              </TableCell>
              <TableCell>
                <Input
                  value={s.justification}
                  disabled={!s.absent}
                  onChange={(e) =>
                    update(s.id, { justification: e.target.value })
                  }
                  placeholder="Motif de l'absence"
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div>
        <Button onClick={handleSave} disabled={isPending || students.length === 0}>
          Enregistrer
        </Button>
      </div>
    </div>
  );
}
