// Moderator-based Zodex waybill link rule (Amr, 14 Dec 2026).
//
// Zodex «رقم الطلب» (shippings.php) carries the NAME of the moderator who
// registered the order. A waybill is auto-linked only when
//   customer phone matches (phone / phone2)  AND  Zodex moderator name == order moderator.
// The amount no longer matters. Name mismatch → NOT linked (manual link as before).
//
// Pure functions only (no Deno/Supabase imports) so they can be unit-tested.

import { amountMatchesZodex, isCancelledStatus } from "./zodexSync.ts";

/** Match reason written to zodex_bill_link_audit.match_reason. */
export const MODERATOR_LINK_REASON = "phone+moderator";
/** «رقم الطلب» empty → legacy phone+amount rule (Amr, 14 Dec 2026). */
export const LEGACY_EMPTY_MODERATOR_REASON = "legacy_empty_moderator";
/** Two or more waybills of the same moderator + same customer phone compete for the same order(s) → none linked. */
export const COMPETING_REASON = "competing_waybills_same_moderator_phone";

/**
 * EDITABLE alias map: how a moderator's name may be spelled on the Zodex side.
 * Key = the moderator's name on coc (display_name / canonical_name, any spelling:
 * it is normalized). Value = extra spellings seen in Zodex «رقم الطلب».
 * These are compared AFTER the generic normalization, as whole words.
 * Add a line here (and redeploy sync-zodex-shipments) to confirm a new alias.
 */
export const ZODEX_MODERATOR_ALIASES: Record<string, string[]> = {
  // coc «سها» is written «سهي» / «سهى» in Zodex (Amr, 14 Dec 2026).
  "سها": ["سهي", "سهى"],
  // Old Zodex name «منال» = هاجر; «فاظمه» = typo of فاطمة (Amr, 14 Dec 2026).
  "هاجر": ["منال"],
  "فاطمة": ["فاظمه"],
};

const DIACRITICS = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g; // tashkeel + superscript alef + quranic marks
const TATWEEL = /\u0640/g;

/**
 * Generic Arabic normalization for NAME comparison:
 * strips diacritics + tatweel, أ إ آ ٱ → ا, ى → ي, ة → ه, lowercases Latin.
 * Final ا vs ي is NOT equivalent (that is what the alias map is for).
 * Spaces are kept here (word boundaries); use compactName() to strip them.
 */
export function normalizeArabicName(s: string | null | undefined): string {
  return String(s || "")
    .replace(DIACRITICS, "")
    .replace(TATWEEL, "")
    .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627")
    .replace(/\u0649/g, "\u064A")
    .replace(/\u0629/g, "\u0647")
    .replace(/[\u0660-\u0669\d]/g, " ") // Arabic-Indic / Latin digits (moderator phone) are not part of a name
    .replace(/[^\p{L}\s]/gu, " ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Normalized and without spaces (for «فاطمة حماده» vs «فاطمةحماده» tolerance). */
export function compactName(s: string | null | undefined): string {
  return normalizeArabicName(s).replace(/\s+/g, "");
}

export interface ModeratorRef {
  id: string;
  display_name?: string | null;
  canonical_name?: string | null;
}

/** All normalized spellings (own names + aliases) for one moderator. */
export function moderatorSpellings(
  m: ModeratorRef,
  aliases: Record<string, string[]> = ZODEX_MODERATOR_ALIASES,
): string[] {
  const own = [m.display_name, m.canonical_name].map(compactName).filter(Boolean);
  const out = new Set<string>(own);
  for (const [key, list] of Object.entries(aliases)) {
    if (own.includes(compactName(key))) for (const a of list) { const c = compactName(a); if (c) out.add(c); }
  }
  return [...out];
}

/**
 * Which moderators are named inside the Zodex «رقم الطلب» text?
 * The field may contain the name among other text (e.g. «آيه 01028181775»,
 * «فاطمه حماده»): we look for the moderator's spelling as a whole word, or as a
 * run of consecutive words, so «مريم» does not match inside «مريمان».
 * Returns the matching moderator ids (usually 0 or 1).
 */
export function moderatorsInZodexText(
  zodexText: string | null | undefined,
  moderators: ModeratorRef[],
  aliases: Record<string, string[]> = ZODEX_MODERATOR_ALIASES,
): string[] {
  const words = normalizeArabicName(zodexText).split(" ").filter(Boolean);
  if (!words.length) return [];
  // every run of 1..3 consecutive words, compacted
  const runs = new Set<string>();
  for (let i = 0; i < words.length; i++) {
    let acc = "";
    for (let j = i; j < Math.min(words.length, i + 3); j++) { acc += words[j]; runs.add(acc); }
  }
  const hit: string[] = [];
  for (const m of moderators) {
    if (moderatorSpellings(m, aliases).some((sp) => runs.has(sp))) hit.push(m.id);
  }
  return hit;
}

/** Resolve an order's moderator: moderator_id → cm_moderators, else the free-text name. */
export function orderModeratorId(
  o: { moderator_id?: string | null; moderator?: string | null },
  moderators: ModeratorRef[],
  aliases: Record<string, string[]> = ZODEX_MODERATOR_ALIASES,
): string | null {
  if (o.moderator_id && moderators.some((m) => m.id === o.moderator_id)) return o.moderator_id;
  if (o.moderator) {
    const ids = moderatorsInZodexText(o.moderator, moderators, aliases);
    if (ids.length === 1) return ids[0];
  }
  return null;
}

export type ModeratorLinkFailure =
  | "no_moderator_in_zodex_row"      // «رقم الطلب» empty / not found on the row
  | "moderator_name_unknown"         // text present but names no cm_moderators moderator
  | "moderator_name_ambiguous"       // names two different moderators
  | "moderator_mismatch"             // phone matches orders, none registered by that moderator
  | "ambiguous_orders";              // several equally close orders, amount can't separate them

export type ModeratorLinkPick<T> =
  | { winner: T; reason: string; flags: string[]; failure?: undefined; amountOk: boolean }
  | { winner?: undefined; failure: ModeratorLinkFailure; detail?: Record<string, unknown> };

/** Orders whose distance from the shipment date differs by at most this many minutes are "equally close" → amount tie-break. */
export const MODERATOR_TIE_WINDOW_MIN = 10;

/**
 * Pick the order for a waybill among candidates ALREADY filtered for phone,
 * carrier eligibility (private courier / draft out), no waybill yet, and the
 * same-month rule. Pure; no I/O.
 *
 * - Zodex name must name exactly one moderator (alias-aware).
 * - Only orders of that moderator are considered.
 * - Open orders preferred; cancelled used only when no open one (documentation link).
 *   A return bill links only to a cancelled order (as before).
 * - The order closest in time to the Zodex shipment date wins. Live data (7 days, 255 waybills):
 *   staff often create the coc order up to ~2h AFTER the shipment was registered in Zodex, so
 *   "created before the shipment" cannot be required; absolute distance is used.
 *   Orders whose distance is within MODERATOR_TIE_WINDOW_MIN of the best one are tie candidates →
 *   amount decides; still tied → refuse (ambiguous_orders).
 */
export function pickModeratorLinkWinner<
  T extends { id: string; total?: number | null; created_at: string; status?: string | null; moderator_id?: string | null; moderator?: string | null },
>(
  candidates: T[],
  ctx: {
    zodexModeratorText: string | null | undefined;
    moderators: ModeratorRef[];
    billCreatedAt: string | null | undefined;
    cod: number;
    returnBill?: boolean;
    aliases?: Record<string, string[]>;
  },
): ModeratorLinkPick<T> {
  const aliases = ctx.aliases ?? ZODEX_MODERATOR_ALIASES;
  const text = String(ctx.zodexModeratorText || "").trim();
  if (!normalizeArabicName(text)) return { failure: "no_moderator_in_zodex_row" };
  const named = moderatorsInZodexText(text, ctx.moderators, aliases);
  if (!named.length) return { failure: "moderator_name_unknown" };
  if (named.length > 1) return { failure: "moderator_name_ambiguous", detail: { moderators: named } };
  const modId = named[0];

  const mine = candidates.filter((c) => orderModeratorId(c, ctx.moderators, aliases) === modId);
  if (!mine.length) return { failure: "moderator_mismatch", detail: { candidates: candidates.length } };

  const cancelled = mine.filter((c) => isCancelledStatus(c.status));
  const open = mine.filter((c) => !isCancelledStatus(c.status));
  const pool = ctx.returnBill ? cancelled : (open.length ? open : cancelled);
  if (!pool.length) return { failure: "moderator_mismatch", detail: { candidates: candidates.length, reason: "only_open_orders_for_return_bill" } };

  const billMs = ctx.billCreatedAt ? new Date(ctx.billCreatedAt).getTime() : NaN;
  const dist = (c: T) => {
    const t = new Date(c.created_at).getTime();
    return Number.isFinite(billMs) ? Math.abs(t - billMs) : -t; // no bill date: newest order is the closest
  };
  const ranked = pool.map((c) => ({ c, d: dist(c) })).sort((x, y) => x.d - y.d);
  const best = ranked[0];
  const tied = ranked.filter((r) => r.d - best.d <= MODERATOR_TIE_WINDOW_MIN * 60_000);
  let winner = best.c;
  if (tied.length > 1) {
    const byAmount = tied.filter((r) => amountMatchesZodex(Number(r.c.total || 0), ctx.cod).ok);
    if (byAmount.length !== 1) {
      return { failure: "ambiguous_orders", detail: { tied: tied.length, amount_matches: byAmount.length } };
    }
    winner = byAmount[0].c;
  }
  const flags = isCancelledStatus(winner.status) ? ["cancelled_order_doc"] : [];
  return {
    winner,
    reason: MODERATOR_LINK_REASON + flags.map((f) => "_" + f).join("") + (tied.length > 1 ? "_amount_tiebreak" : ""),
    flags,
    amountOk: ctx.cod > 0 ? amountMatchesZodex(Number(winner.total || 0), ctx.cod).ok : true,
  };
}

/** A Zodex row with no name in «رقم الطلب» (empty, or only a phone / digits). */
export function isEmptyModeratorText(text: string | null | undefined): boolean {
  return !normalizeArabicName(text);
}

export interface CompetingInput {
  bill_no: string;
  /** Moderator ids named in the Zodex «رقم الطلب» (after aliases); competition is per moderator. */
  moderatorIds: string[];
  /** Phone keys of the row (last 9 digits etc.). */
  phoneKeys: string[];
  /** Candidate order ids this bill could link to (phone + eligibility + month + same moderator). */
  candidateOrderIds: string[];
}

/**
 * Amr 14 Dec 2026: if two or more waybills of the SAME moderator and the SAME customer phone
 * compete for the same candidate order(s), NONE of them is linked — even if one would
 * otherwise win. "Compete" = their candidate-order sets (in the current scrape / matching
 * window) share at least one order. Connected components, so A~B and B~C block all three.
 * Returns bill_no → the other competing bill numbers.
 */
export function findCompetingWaybills(bills: CompetingInput[]): Map<string, string[]> {
  const parent = new Map<string, string>();
  const find = (x: string): string => { let r = x; while (parent.get(r) !== r) r = parent.get(r)!; return r; };
  const union = (a: string, b: string) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  for (const b of bills) parent.set(b.bill_no, b.bill_no);
  const idx = new Map<string, string[]>();
  for (const b of bills) {
    for (const m of b.moderatorIds) for (const p of b.phoneKeys) for (const o of b.candidateOrderIds) {
      const k = m + "|" + p + "|" + o;
      const l = idx.get(k) ?? [];
      if (!l.includes(b.bill_no)) l.push(b.bill_no);
      idx.set(k, l);
    }
  }
  for (const l of idx.values()) for (let i = 1; i < l.length; i++) union(l[0], l[i]);
  const groups = new Map<string, string[]>();
  for (const b of bills) { const r = find(b.bill_no); groups.set(r, [...(groups.get(r) ?? []), b.bill_no]); }
  const out = new Map<string, string[]>();
  for (const g of groups.values()) if (g.length > 1) for (const bill of g) out.set(bill, g.filter((x) => x !== bill));
  return out;
}
