import { beforeAll, describe, expect, it } from "vitest";

// أسلوب الرد المصري الطبيعي للمساعد الصوتي (طلب م. عمرو 28-11-2026): تحية بالمثل، سؤال توضيح، متابعات قصيرة، من غير ما الأدوات والقواعد تتغيّر
describe("voice assistant: Egyptian conversational style", () => {
  // deno-lint-ignore no-explicit-any
  let v: any;
  beforeAll(async () => {
    (globalThis as any).Deno = { env: { get: () => undefined } };
    const mod = "../../../supabase/functions/ai-assistant-chat/voice.ts";
    v = await import(/* @vite-ignore */ mod);
  });
  const GM = ["general_manager"];

  it("greetings and thanks are small talk (no tools, no router call); data questions are not", () => {
    for (const q of ["مساء الخير", "صباح الخير يا ياسمين", "ازيك", "إزيك يا ياسمين؟", "السلام عليكم", "شكراً", "تسلمي يا ياسمين، شكراً", "ازيك يا بشمهندس", "مساء الخير يا ياسمين", "أهلا", "مع السلامة"]) {
      expect(v.isSmallTalk(q), q).toBe(true);
    }
    for (const q of ["الطلبات عاملة إيه", "بعنا كام امبارح", "هاتلي الأرقام", "مين أكتر مودريتورة شغالة الشهر ده", "ازيك، بعنا كام امبارح", "والنهارده؟", "طب والشهر اللي فات؟", "ازيك، هاتلي الأرقام", "عامل ايه المخزون"]) {
      expect(v.isSmallTalk(q), q).toBe(false);
    }
    // مفيش كلمة بيانات في التحيات (عشان مايتوجّهوش لأدوات)
    for (const q of ["مساء الخير", "ازيك", "شكراً", "السلام عليكم"]) expect(v.keywordGroups(q)).toEqual([]);
  });

  it("short follow-ups keep the previous topic (no router call)", () => {
    for (const q of ["والنهارده؟", "طب والشهر اللي فات؟", "وامبارح", "والأسبوع اللي فات", "الشهر اللي فات", "وبالنسبة للشهر اللي فات؟"]) expect(v.isFollowUp(q), q).toBe(true);
    for (const q of ["وريني الأرقام", "ازيك", "بعنا كام امبارح", "هاتلي الأرقام", "ووو"]) expect(v.isFollowUp(q), q).toBe(false);
    expect(v.followUpGroups({ q: "مين أكتر مودريتورة شغالة الشهر ده", a: "آية", tools: ["moderator_ranking"] })).toEqual(["team"]);
    expect(v.followUpGroups({ q: "والنهارده؟", a: "3,170", tools: ["sales_summary"] })).toEqual(["sales"]);
    expect(v.followUpGroups({ q: "والنهارده؟", a: "x", tools: [] })).toEqual([]);
    expect(v.followUpGroups(null)).toEqual([]);
  });

  it("vague asks get a clarifying question (no guess); specific asks don't", () => {
    for (const q of ["الطلبات عاملة إيه", "الطلبات عاملة إيه؟", "طب الطلبات ماشية ازاي", "الأوردرات عاملة إيه النهارده", "الدنيا ماشية إزاي", "الشغل عامل إيه"]) {
      expect(v.vagueAskFocus(q), q).toBeTruthy();
    }
    for (const q of ["بعنا كام امبارح", "كام طلب اتلغى الأسبوع ده", "الطلبات المعلقة كام", "مين أكتر مودريتورة شغالة الشهر ده", "زودكس ليهم عندنا كام", "ازيك", "هاتلي الأرقام"]) {
      expect(v.vagueAskFocus(q), q).toBeNull();
    }
  });

  it("system prompt: style block, GM address «يا بشمهندس», never «المالك»/«الأستاذ» as a form of address", () => {
    const p = v.systemPrompt("2026-11-28", GM, [], "chat", []);
    expect(p).toContain("يا بشمهندس");
    expect(p).toContain("«مساء الخير» ← «مساء النور»");
    expect(p).toContain("سؤال واحد بس");
    expect(p).toMatch(/ممنوع تقولي «المالك» أو «الأستاذ»/);
    const sm = v.systemPrompt("2026-11-28", ["sales_manager"], [], "chat", []);
    expect(sm).not.toContain("م. عمرو");
    expect(sm).toContain("خاطبي السائل بـ«حضرتك»");
  });

  it("system prompt keeps every safety rule from before", () => {
    const p = v.systemPrompt("2026-11-28", GM, [], "data", []);
    for (const must of [
      "أي رقم لازم يكون من نتيجة أداة اتنادت دلوقتي",
      "ممنوعة إلا لو أداة اتنادت فعلًا ورجّعت error=forbidden",
      "data_until",
      "must_say",
      "ممنوع أي ادعاءات دينية أو صحية",
      "الأرقام بالأرقام اللاتينية",
      "من غير Markdown",
      "ممنوع تقري أرقام الطلبات أو أرقام تليفونات أو أسماء عملاء",
    ]) expect(p, must).toContain(must);
  });

  it("modes: chat = no data; clarify lists real topics; data has none of those blocks; history only as context", () => {
    expect(v.systemPrompt("2026-11-28", GM, [], "chat", [])).toContain("وضع الرد الحالي: كلام عادي");
    const c = v.systemPrompt("2026-11-28", GM, [], "clarify", []);
    expect(c).toContain("وضع الرد الحالي: مفيش أداة اتحددت");
    expect(c).toContain("المبيعات وحالة الطلبات والإلغاءات");
    const d = v.systemPrompt("2026-11-28", GM, [], "data", []);
    expect(d).not.toContain("وضع الرد الحالي");
    expect(d).not.toContain("المدير: ");
    const h = v.systemPrompt("2026-11-28", GM, [], "data", [{ q: "بعنا كام امبارح", a: "امبارح 52,160 جنيه", tools: ["sales_summary"] }]);
    expect(h).toContain("المحادثة السابقة (للسياق بس، مش مصدر أرقام)");
    expect(h).toContain("المدير: بعنا كام امبارح");
    // مفيش تكرار: لو الرد اللي فات فيه «يا بشمهندس» وعرض، البرومبت بيمنعهم المرة دي
    const r = v.systemPrompt("2026-11-28", GM, [], "data", [{ q: "ازيك", a: "يا بشمهندس، تمام. تحب أجيبلك إيه؟", tools: [] }]);
    expect(r).toContain("فمتقوليهاش المرة دي");
    expect(r).toContain("متقفليش بعرض المرة دي");
    expect(r).toContain("نوّعي صيغة البداية");
  });

  it("'not available' fallback is natural but still says the exact fixed phrase and lists topics", () => {
    const a = v.guardNoToolAnswer("المعلومة دي مش ضمن صلاحيات حسابك", false, GM);
    expect(a).toContain("ده مش متاح في المساعد لسه");
    expect(a).toContain(v.voiceTopics(GM));
    expect(v.guardNoToolAnswer("المعلومة دي مش ضمن صلاحيات حسابك", true, GM)).toBe("المعلومة دي مش ضمن صلاحيات حسابك");
    expect(v.guardNoToolAnswer("مساء النور", false, GM)).toBe("مساء النور");
  });

  it("history: recent turns only, from the audit log of this user (static wiring checks)", async () => {
    const calls: Array<[string, unknown[]]> = [];
    const rows = [
      { question: "بعنا كام امبارح", answer: "امبارح 52,160 جنيه", tools: [{ tool: "sales_summary", status: "ok" }], created_at: "2026-11-28T10:00:00Z" },
      { question: "مين الأحسن", answer: "آية", tools: [], created_at: "2026-11-28T10:01:00Z" },
    ];
    // deno-lint-ignore no-explicit-any
    const q: any = {
      select() { return q; },
      eq(...a: unknown[]) { calls.push(["eq", a]); return q; },
      in(...a: unknown[]) { calls.push(["in", a]); return q; },
      gte(...a: unknown[]) { calls.push(["gte", a]); return q; },
      order() { return q; },
      limit(n: number) { calls.push(["limit", [n]]); return Promise.resolve({ data: [...rows].reverse() }); },
    };
    const h = await v.loadVoiceHistory({ from: () => q }, "u1");
    expect(h.map((t: { q: string }) => t.q)).toEqual(["بعنا كام امبارح", "مين الأحسن"]); // الأقدم الأول
    expect(h[0].tools).toEqual(["sales_summary"]);
    expect(calls.find((c) => c[0] === "eq")![1]).toEqual(["user_id", "u1"]);
    expect(calls.find((c) => c[0] === "limit")![1]).toEqual([3]);
    // فشل القراءة ما يوقفش الإجابة
    expect(await v.loadVoiceHistory({ from: () => { throw new Error("x"); } }, "u1")).toEqual([]);
  });
});
