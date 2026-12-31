const AI_EMAILS = new Set([
  "amr.youssef@coceg.net",
  "amryousief2010@gmail.com",
  "ahmed.elgamal@coceg.net",
  "alaa.elqenawy@coceg.net",
]);

const AI_USER_IDS = new Set([
  "7bda161e-9622-49f0-925f-5d613a6fb6c1",
  "23a6a2ad-ecf1-45f6-bb28-f79327976e2d",
  "e0565e51-ee39-4adf-8b36-f7255d7ac2a4",
  "77b71c5f-cfa8-42bc-85de-ae536a3ec1c1",
]);

export function canSeeShippingAi(email?: string | null, _fullName?: string | null, userId?: string | null) {
  if (userId && AI_USER_IDS.has(userId)) return true;
  return !!email && AI_EMAILS.has(email.trim().toLowerCase());
}
