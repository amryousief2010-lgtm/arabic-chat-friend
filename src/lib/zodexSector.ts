// Zodex sector helpers for the order UI (phase 1). Pure, no network. normalizeArabic mirrors SQL public.zodex_norm().
export interface ZodexSector { sector_id: number; name: string; key_words: string | null; gov_id: string | null; gov_name: string | null; name_norm: string; kw_norm: string[]; is_active: boolean }
export type SuggestionConfidence = "high" | "medium" | "low" | "none";
export interface ZodexSuggestion { sector_id: number | null; sector_name: string | null; gov_name: string | null; confidence: SuggestionConfidence; reason: string; candidates: number }

export function normalizeArabic(t: string | null | undefined): string {
  return String(t ?? "").toLowerCase()
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[-_/\\.,;:()،؛"'!?؟]+/g, " ").replace(/\s+/g, " ").trim();
}

/** Cities Zodex cannot tell apart (they are governorate names): never remembered, never auto-trusted. */
export const GENERIC_CITIES = ["القاهره", "الجيزه", "مصر", "egypt", "cairo", "giza"];

/** Searchable dropdown filter: every typed word must appear in the name, key words or governorate; the suggestion floats to the top. */
export function filterSectors(sectors: ZodexSector[], query: string, suggestedId?: number | null, limit = 60): ZodexSector[] {
  const words = normalizeArabic(query).split(" ").filter(Boolean);
  const hit = (s: ZodexSector) => {
    if (!s.is_active) return false;
    if (words.length === 0) return true;
    const hay = s.name_norm + " " + s.kw_norm.join(" ") + " " + normalizeArabic(s.gov_name);
    return words.every((w) => hay.includes(w));
  };
  const out = sectors.filter(hit);
  out.sort((a, b) => {
    if (suggestedId != null) { if (a.sector_id === suggestedId) return -1; if (b.sector_id === suggestedId) return 1; }
    const ax = words.length > 0 && a.name_norm === words.join(" ") ? 0 : 1;
    const bx = words.length > 0 && b.name_norm === words.join(" ") ? 0 : 1;
    return ax - bx || a.name.localeCompare(b.name, "ar");
  });
  return out.slice(0, limit);
}

export const CONFIDENCE_LABEL_AR: Record<SuggestionConfidence, string> = {
  high: "مقترح من الذاكرة", medium: "مقترح بالاسم", low: "مقترح تقريبي", none: "مفيش اقتراح",
};
export function sectorLabel(s: Pick<ZodexSector, "name" | "gov_name">): string { return s.gov_name ? s.name + " — " + s.gov_name : s.name; }
