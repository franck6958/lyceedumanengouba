export type NotificationLocale = "fr" | "en";

export type NotificationContent = { subject: string; body: string };

type RollCallContext = {
  studentName: string;
  className: string;
  teacherName: string | null;
  date: string;
};

/** "2026-12-24" → "24/12/2026" */
function shortDate(date: string): string {
  return date.split("-").reverse().join("/");
}

export function presenceTemplate(
  locale: NotificationLocale,
  p: RollCallContext & { corrected: boolean }
): NotificationContent {
  const date = shortDate(p.date);
  if (locale === "en") {
    const by = p.teacherName ? ` by ${p.teacherName}` : "";
    return {
      subject: `Present — ${p.studentName}`,
      body: `Dear parent,\n\n${p.studentName} (${p.className}) was marked present on ${date}${by}.${p.corrected ? " This corrects the absence reported earlier." : ""}\n\n— EDUMANENGOUBA`,
    };
  }
  const by = p.teacherName ? ` par ${p.teacherName}` : "";
  return {
    subject: `Présence — ${p.studentName}`,
    body: `Bonjour,\n\nPrésence confirmée pour ${p.studentName} (${p.className}) le ${date}, appel fait${by || " par le lycée"}.${p.corrected ? " Ce message corrige l'absence signalée précédemment." : ""}\n\n— EDUMANENGOUBA`,
  };
}

export function absenceTemplate(
  locale: NotificationLocale,
  p: RollCallContext & { justified: boolean }
): NotificationContent {
  const date = shortDate(p.date);
  if (locale === "en") {
    const by = p.teacherName ? ` by ${p.teacherName}` : "";
    return {
      subject: `Absence recorded — ${p.studentName}`,
      body: `Dear parent,\n\nAn absence was recorded for ${p.studentName} (${p.className}) on ${date}${by} — ${p.justified ? "justified" : "unjustified"}.\n\n— EDUMANENGOUBA`,
    };
  }
  const by = p.teacherName ? ` par ${p.teacherName}` : "";
  return {
    subject: `Absence enregistrée — ${p.studentName}`,
    body: `Bonjour,\n\nUne absence a été enregistrée pour ${p.studentName} (${p.className}) le ${date}${by} — ${p.justified ? "justifiée" : "non justifiée"}.\n\n— EDUMANENGOUBA`,
  };
}

export function resultsTemplate(
  locale: NotificationLocale,
  p: {
    studentName: string;
    termName: string;
    average: number | null;
    rank: number | null;
    classSize: number;
  }
): NotificationContent {
  const average = p.average !== null ? p.average.toFixed(2) : "-";
  const rank = p.rank !== null ? `${p.rank}/${p.classSize}` : "-";
  if (locale === "en") {
    return {
      subject: `Report card available — ${p.studentName} (${p.termName})`,
      body: `Dear parent,\n\nThe report card for ${p.studentName} — ${p.termName} is now available.\nAverage: ${average}/20 — Rank: ${rank}.\n\n— EDUMANENGOUBA`,
    };
  }
  return {
    subject: `Bulletin disponible — ${p.studentName} (${p.termName})`,
    body: `Bonjour,\n\nLe bulletin de ${p.studentName} — ${p.termName} est disponible.\nMoyenne : ${average}/20 — Rang : ${rank}.\n\n— EDUMANENGOUBA`,
  };
}

export function paymentTemplate(
  locale: NotificationLocale,
  p: { studentName: string; amount: number; receiptNumber: string }
): NotificationContent {
  const amount = `${p.amount.toLocaleString("fr-FR")} FCFA`;
  if (locale === "en") {
    return {
      subject: `Payment received — ${p.studentName}`,
      body: `Dear parent,\n\nWe confirm receipt of ${amount} for ${p.studentName} (receipt ${p.receiptNumber}).\n\n— EDUMANENGOUBA`,
    };
  }
  return {
    subject: `Paiement enregistré — ${p.studentName}`,
    body: `Bonjour,\n\nNous confirmons la réception de ${amount} pour ${p.studentName} (reçu ${p.receiptNumber}).\n\n— EDUMANENGOUBA`,
  };
}

export function feeReminderTemplate(
  locale: NotificationLocale,
  p: { studentName: string; overdueAmount: number }
): NotificationContent {
  const amount = `${p.overdueAmount.toLocaleString("fr-FR")} FCFA`;
  if (locale === "en") {
    return {
      subject: `Overdue fees — ${p.studentName}`,
      body: `Dear parent,\n\nThe fees for ${p.studentName} show an overdue balance of ${amount}. Please contact the bursar's office to regularise the situation.\n\n— EDUMANENGOUBA`,
    };
  }
  return {
    subject: `Frais en retard — ${p.studentName}`,
    body: `Bonjour,\n\nLes frais de ${p.studentName} présentent un solde en retard de ${amount}. Merci de vous rapprocher de l'intendance pour régulariser la situation.\n\n— EDUMANENGOUBA`,
  };
}

export function announcementTemplate(
  locale: NotificationLocale,
  p: { title: string; body: string }
): NotificationContent {
  return locale === "en"
    ? { subject: `Announcement: ${p.title}`, body: p.body }
    : { subject: `Annonce : ${p.title}`, body: p.body };
}
