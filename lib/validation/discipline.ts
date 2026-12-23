import { z } from "zod";

export const absenceEntrySchema = z.object({
  student_id: z.string().min(1),
  absent: z.boolean(),
  justified: z.boolean(),
  justification: z.string().optional(),
});
export type AbsenceEntryValues = z.infer<typeof absenceEntrySchema>;

export const absencesBatchSchema = z.object({
  class_id: z.string().min(1),
  date: z.iso.date(),
  entries: z.array(absenceEntrySchema),
});
export type AbsencesBatchValues = z.infer<typeof absencesBatchSchema>;

export const sanctionSchema = z.object({
  student_id: z.string().min(1),
  type: z.string().min(1),
  reason: z.string().min(1),
  date: z.string().min(1),
});
export type SanctionValues = z.infer<typeof sanctionSchema>;
