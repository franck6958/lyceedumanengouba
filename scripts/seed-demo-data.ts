// Adds demo data for the current school year: subjects and coefficients, terms
// and sequences, guardians, grades, absences, fees, installments and payments.
// Local databases only. Each block is skipped when its data already exists, and
// everything is written in one transaction.
//
// Usage (after seed:classes and seed:students):
//   npx tsx --env-file=.env.local scripts/seed-demo-data.ts

import { randomUUID } from "crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];
const host = new URL(process.env.DATABASE_URL ?? "postgresql://missing").hostname;
if (!LOCAL_HOSTS.includes(host)) {
  console.error(`Refusing to write demo data to a non-local database (${host}).`);
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

type Code = "FR" | "EN";
type SubjectDef = { fr: string; en: string; code: string };

const SUBJECTS: Record<string, SubjectDef> = {
  french: { fr: "Français", en: "French", code: "FRA" },
  english: { fr: "Anglais", en: "English Language", code: "ENG" },
  maths: { fr: "Mathématiques", en: "Mathematics", code: "MAT" },
  history: { fr: "Histoire", en: "History", code: "HIS" },
  geography: { fr: "Géographie", en: "Geography", code: "GEO" },
  civics: { fr: "Éducation à la citoyenneté", en: "Citizenship Education", code: "ECM" },
  sport: { fr: "Éducation physique et sportive", en: "Physical Education", code: "EPS" },
  computing: { fr: "Informatique", en: "Computer Science", code: "INF" },
  biology: { fr: "SVT", en: "Biology", code: "SVT" },
  physics: { fr: "Physique", en: "Physics", code: "PHY" },
  chemistry: { fr: "Chimie", en: "Chemistry", code: "CHI" },
  philosophy: { fr: "Philosophie", en: "Philosophy", code: "PHI" },
  literature: { fr: "Littérature", en: "Literature in English", code: "LIT" },
  economics: { fr: "Économie", en: "Economics", code: "ECO" },
  accounting: { fr: "Comptabilité", en: "Accounting", code: "CPT" },
};

/** Subject key -> coefficient for a class. */
function curriculum(code: Code, level: string, name: string): Record<string, number> {
  const core = { french: 3, english: 3, maths: 3, civics: 2, sport: 2, computing: 2 };
  const stream = name.slice(level.length).trim();
  if (code === "EN") {
    if (stream === "Arts")
      return { ...core, maths: 1, literature: 5, history: 5, geography: 4, philosophy: 2 };
    if (stream === "Science")
      return { ...core, maths: 5, physics: 5, chemistry: 5, biology: 5 };
    if (stream === "Commercial")
      return { ...core, economics: 5, accounting: 5, geography: 3 };
    return { ...core, english: 5, maths: 5, literature: 2, history: 2, geography: 2, biology: 3, physics: 3, chemistry: 3 };
  }
  const philosophy: Record<string, number> = level === "Tle" ? { philosophy: stream === "A" ? 4 : 2 } : {};
  if (stream === "A")
    return { ...core, french: 5, english: 4, maths: 2, literature: 4, history: 3, geography: 3, biology: 1, ...philosophy };
  if (stream === "C" || stream === "E")
    return { ...core, maths: 6, physics: 4, chemistry: 3, biology: 2, history: 1, geography: 1, ...philosophy };
  if (stream === "D")
    return { ...core, maths: 4, physics: 3, chemistry: 3, biology: 5, history: 1, geography: 1, ...philosophy };
  if (stream === "TI")
    return { ...core, maths: 5, computing: 6, physics: 3, history: 1, geography: 1, ...philosophy };
  return { ...core, french: 5, maths: 4, history: 2, geography: 2, biology: 2, physics: 2, chemistry: 2 };
}

// Fixed seed, so that a fresh database always gets comparable data.
let state = 20262027;
function rand(): number {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T,>(items: readonly T[]): T => items[Math.floor(rand() * items.length)];
const normal = () =>
  Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

async function inChunks<T>(rows: T[], insert: (chunk: T[]) => Promise<unknown>) {
  for (let i = 0; i < rows.length; i += 2000) await insert(rows.slice(i, i + 2000));
}

const FATHERS = {
  FR: ["Jean", "Pierre", "Paul", "Joseph", "Bernard", "Alain", "Serge", "Hervé"],
  EN: ["Emmanuel", "Terence", "Clovis", "Ferdinand", "Roland", "Godlove"],
};
const MOTHERS = {
  FR: ["Marie", "Chantal", "Solange", "Brigitte", "Florence", "Rosine", "Sylvie"],
  EN: ["Comfort", "Glory", "Ruth", "Miriam", "Patience", "Mercy", "Vera"],
};
const REASONS = {
  FR: ["Maladie (certificat médical)", "Rendez-vous médical", "Événement familial", "Deuil"],
  EN: ["Illness (medical certificate)", "Medical appointment", "Family event", "Bereavement"],
};
const FIRST_CYCLE = ["6ème", "5ème", "4ème", "3ème", "Form 1", "Form 2", "Form 3", "Form 4", "Form 5"];

async function main() {
  const year = await prisma.schoolYear.findFirst({ where: { isCurrent: true } });
  if (!year) throw new Error("No current school year. Run the base seed first.");
  const { establishmentId } = year;
  const startYear = year.startDate.getUTCFullYear();
  const day = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
  const now = new Date();

  const sections = await prisma.section.findMany({ where: { establishmentId } });
  const classes = await prisma.class.findMany({
    where: { schoolYearId: year.id },
    include: { section: true, enrollments: { where: { status: "active" }, include: { student: true } } },
    orderBy: { name: "asc" },
  });
  const pupils = classes.flatMap((c) =>
    c.enrollments.map((e) => ({ ...e.student, classId: c.id, code: c.section.code as Code }))
  );
  if (pupils.length === 0) throw new Error("No enrolled students. Run seed:students first.");

  await prisma.$transaction(
    async (tx) => {
      // Subjects and coefficients
      if ((await tx.classSubject.count({ where: { class: { schoolYearId: year.id } } })) === 0) {
        for (const c of classes) {
          for (const [key, coefficient] of Object.entries(
            curriculum(c.section.code as Code, c.level, c.name)
          )) {
            const def = SUBJECTS[key];
            const subject = await tx.subject.upsert({
              where: { sectionId_nameFr: { sectionId: c.sectionId, nameFr: def.fr } },
              update: {},
              create: { establishmentId, sectionId: c.sectionId, nameFr: def.fr, nameEn: def.en, code: def.code },
            });
            await tx.classSubject.create({ data: { classId: c.id, subjectId: subject.id, coefficient } });
          }
        }
        console.log("Subjects and coefficients: created.");
      } else console.log("Subjects: already present, skipped.");

      // Terms and sequences
      if ((await tx.term.count({ where: { schoolYearId: year.id } })) === 0) {
        for (const s of sections) {
          for (const order of [1, 2, 3]) {
            await tx.term.create({
              data: {
                schoolYearId: year.id,
                sectionId: s.id,
                order,
                name: s.code === "FR" ? `Trimestre ${order}` : `Term ${order}`,
                sequences: {
                  create: [1, 2].map((n) => ({
                    order: n,
                    name: `${s.code === "FR" ? "Séquence" : "Sequence"} ${(order - 1) * 2 + n}`,
                  })),
                },
              },
            });
          }
        }
        console.log("Terms and sequences: created.");
      } else console.log("Terms: already present, skipped.");

      // Guardians: siblings share a last name and the same guardians
      if ((await tx.studentGuardian.count()) === 0) {
        const byName = new Map<string, typeof pupils>();
        for (const p of pupils) {
          const key = `${p.code}|${p.lastName}`;
          byName.set(key, [...(byName.get(key) ?? []), p]);
        }
        const guardians: { id: string; establishmentId: string; firstName: string; lastName: string; phone: string; email: string }[] = [];
        const links: { studentId: string; guardianId: string; relationship: string; isPrimary: boolean }[] = [];
        for (const group of byName.values()) {
          const queue = group.map((p) => ({ p, k: rand() })).sort((a, b) => a.k - b.k).map((x) => x.p);
          while (queue.length > 0) {
            const r = rand();
            const children = queue.splice(0, r < 0.65 ? 1 : r < 0.92 ? 2 : 3);
            const { code, lastName } = children[0];
            const kind = rand();
            const parents = kind < 0.45 ? ["father", "mother"] : kind < 0.75 ? ["mother"] : kind < 0.93 ? ["father"] : ["tutor"];
            parents.forEach((parent, i) => {
              const id = randomUUID();
              const n = String(guardians.length + 1).padStart(4, "0");
              guardians.push({
                id,
                establishmentId,
                firstName: pick(parent === "mother" ? MOTHERS[code] : FATHERS[code]),
                lastName,
                // Placeholder numbers and a reserved domain: never reach anyone.
                phone: `+237 600 00 ${n.slice(0, 2)} ${n.slice(2)}`,
                email: `parent${n}@example.test`,
              });
              const relationship = {
                FR: { father: "Père", mother: "Mère", tutor: "Tuteur" },
                EN: { father: "Father", mother: "Mother", tutor: "Guardian" },
              }[code][parent as "father" | "mother" | "tutor"];
              for (const c of children) links.push({ studentId: c.id, guardianId: id, relationship, isPrimary: i === 0 });
            });
          }
        }
        await inChunks(guardians, (data) => tx.guardian.createMany({ data }));
        await inChunks(links, (data) => tx.studentGuardian.createMany({ data }));
        console.log(`Guardians: ${guardians.length} created, ${links.length} links.`);
      } else console.log("Guardians: already present, skipped.");

      // Grades, for the terms that are already over
      const termEnds = [day(startYear, 12, 18), day(startYear + 1, 3, 26), day(startYear + 1, 6, 11)];
      if ((await tx.grade.count({ where: { class: { schoolYearId: year.id } } })) === 0) {
        const terms = await tx.term.findMany({ where: { schoolYearId: year.id }, include: { sequences: true } });
        const classSubjects = await tx.classSubject.findMany({ where: { class: { schoolYearId: year.id } } });
        const rows: { studentId: string; subjectId: string; classId: string; sequenceId: string; score: number }[] = [];
        for (const c of classes) {
          const sequences = terms
            .filter((t) => t.sectionId === c.sectionId && termEnds[t.order - 1] < now)
            .flatMap((t) => t.sequences);
          const subjects = classSubjects
            .filter((cs) => cs.classId === c.id)
            .map((cs) => ({ id: cs.subjectId, difficulty: normal() * 0.8 }));
          for (const e of c.enrollments) {
            const ability = 11 + normal() * 2.6;
            for (const s of subjects) {
              const level = ability + s.difficulty + normal() * 1.5;
              for (const q of sequences) {
                if (rand() < 0.02) continue; // missed the assessment
                const score = Math.round(clamp(level + normal() * 1.3, 0.5, 19.5) * 4) / 4;
                rows.push({ studentId: e.studentId, subjectId: s.id, classId: c.id, sequenceId: q.id, score });
              }
            }
          }
        }
        await inChunks(rows, (data) => tx.grade.createMany({ data }));
        console.log(`Grades: ${rows.length} created.`);
      } else console.log("Grades: already present, skipped.");

      // Absences on past school days of the first term
      if ((await tx.absence.count({ where: { class: { schoolYearId: year.id } } })) === 0) {
        const days: Date[] = [];
        for (let d = day(startYear, 9, 7); d <= termEnds[0] && d < now; d = new Date(d.getTime() + 86_400_000)) {
          if (d.getUTCDay() % 6 !== 0) days.push(d);
        }
        const rows: { studentId: string; classId: string; date: Date; justified: boolean; justification: string | null }[] = [];
        for (const p of pupils) {
          const r = rand();
          const rate = r < 0.3 ? 0 : r < 0.88 ? 0.02 : 0.09;
          for (const date of days) {
            if (rand() >= rate) continue;
            const justified = rand() < 0.55;
            rows.push({ studentId: p.id, classId: p.classId, date, justified, justification: justified ? pick(REASONS[p.code]) : null });
          }
        }
        await inChunks(rows, (data) => tx.absence.createMany({ data }));
        console.log(`Absences: ${rows.length} created.`);
      } else console.log("Absences: already present, skipped.");

      // Fees, installments and payments
      const feeData = await Promise.all([
        tx.feeSchedule.count({ where: { schoolYearId: year.id } }),
        tx.feeInstallment.count({ where: { schoolYearId: year.id } }),
        tx.payment.count({ where: { schoolYearId: year.id } }),
      ]);
      if (feeData.every((n) => n === 0)) {
        const APEE = 25_000;
        const tuition = new Map(classes.map((c) => [c.id, FIRST_CYCLE.includes(c.level) ? 20_000 : 30_000]));
        await tx.feeSchedule.createMany({
          data: [
            { establishmentId, schoolYearId: year.id, classId: null, category: "APEE", amount: APEE },
            ...classes.map((c) => ({
              establishmentId, schoolYearId: year.id, classId: c.id, category: "Scolarité", amount: tuition.get(c.id)!,
            })),
          ],
        });
        const installments: { establishmentId: string; studentId: string; schoolYearId: string; label: string; amount: number; dueDate: Date }[] = [];
        const payments: { studentId: string; schoolYearId: string; amount: number; method: string; reference: string | null; receiptNumber: string; paidAt: Date }[] = [];
        const opening = day(startYear, 9, 1).getTime();
        const window = Math.min(now.getTime(), day(startYear, 12, 18).getTime()) - opening;
        for (const p of pupils) {
          const due = APEE + tuition.get(p.classId)!;
          const parts = [20_000, 15_000, due - 35_000];
          const dates = [day(startYear, 9, 30), day(startYear, 11, 30), day(startYear + 1, 2, 28)];
          parts.forEach((amount, i) =>
            installments.push({
              establishmentId, studentId: p.id, schoolYearId: year.id, amount, dueDate: dates[i],
              label: p.code === "FR" ? `Tranche ${i + 1}` : `Installment ${i + 1}`,
            })
          );
          const r = rand();
          const amounts =
            r < 0.12 ? [] : r < 0.24 ? [10_000] : r < 0.45 ? [parts[0]] : r < 0.75 ? [parts[0], parts[1]] : r < 0.9 ? parts : [due];
          const times = amounts.map(() => opening + rand() * window).sort((a, b) => a - b);
          amounts.forEach((amount, i) => {
            const momo = rand() < 0.4;
            const id = randomUUID().replace(/-/g, "").toUpperCase();
            payments.push({
              studentId: p.id, schoolYearId: year.id, amount,
              method: momo ? "mobile_money" : "cash",
              reference: momo ? `TEST-${id.slice(12, 20)}` : null,
              receiptNumber: `REC-${startYear}-${id.slice(0, 12)}`,
              paidAt: new Date(times[i]),
            });
          });
        }
        await inChunks(installments, (data) => tx.feeInstallment.createMany({ data }));
        await inChunks(payments, (data) => tx.payment.createMany({ data }));
        console.log(`Fees: ${installments.length} installments, ${payments.length} payments created.`);
      } else console.log("Fees: already present, skipped.");
    },
    { maxWait: 10_000, timeout: 120_000 }
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
