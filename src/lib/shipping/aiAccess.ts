const AI_EMAILS = new Set([
  "amr.youssef@coceg.net",
  "amryousief2010@gmail.com",
  "ahmed.elgamal@coceg.net",
  "alaa.elqenawy@coceg.net",
  "qa.manager@coceg-rehearsal.test",
]);

const AI_NAMES = ["عمرو يوسف", "أحمد الجمل", "آلاء", "الاء"];

export function canSeeShippingAi(email?: string | null, fullName?: string | null) {
  if (email && AI_EMAILS.has(email.trim().toLowerCase())) return true;
  const name = (fullName || "").trim();
  return AI_NAMES.some((allowed) => name.includes(allowed));
}
