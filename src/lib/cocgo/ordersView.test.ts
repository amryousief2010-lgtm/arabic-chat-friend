import { describe, expect, it } from "vitest";
import type { CocgoOrder, CocgoRouteRow } from "./api";
import {
  DUE_AFTER_DAYS, EMPTY_FILTERS, UNCLASSIFIED, UNKNOWN_CITY, addDays, applyFilters, areaInfo, cairoDay, diffDays, dueAmount, dueDay, groupOrders, isUrgent, matchesSearch, overdueDays,
  sortOrders, sumDue,
} from "./ordersView";

const TODAY = "2026-12-08";
const mk = (p: Partial<CocgoOrder>): CocgoOrder => ({
  assignment_id: p.order_number ?? "a", order_number: "ORD-1", status: "assigned", customer_name: "عميل", customer_first_name: "عميل",
  customer_phone: "01012345678", customer_phone2: null, area: "طنطا", area_key: "طنطا", area_governorate: "الغربية", governorate: "الغربية",
  order_date: "2026-12-07T10:00:00+00:00", postponed_until: null, fee_status: "pending_courier", ...p,
} as CocgoOrder);
const route = (p: Partial<CocgoRouteRow>) => ({ governorate: "الغربية", area_key: "طنطا", area: "طنطا", is_aliased: true, ...p } as CocgoRouteRow);

describe("dates (Cairo)", () => {
  it("uses the Cairo calendar day, not UTC", () => {
    expect(cairoDay("2026-12-07T22:30:00+00:00")).toBe("2026-12-08"); // 00:30 Cairo
    expect(cairoDay("2026-12-07T21:30:00+00:00")).toBe("2026-12-07");
  });
  it("addDays / diffDays", () => { expect(addDays("2026-12-31", 1)).toBe("2027-01-01"); expect(diffDays("2026-12-08", "2026-12-05")).toBe(3); });
});

describe("urgency rule (3 days after registration, or postponed_until)", () => {
  it("registered today/1/2 days ago → not urgent; 3 days → due today; older → overdue", () => {
    expect(DUE_AFTER_DAYS).toBe(3);
    expect(isUrgent(mk({ order_date: "2026-12-08T08:00:00+00:00" }), TODAY)).toBe(false);
    expect(isUrgent(mk({ order_date: "2026-12-07T08:00:00+00:00" }), TODAY)).toBe(false);
    expect(isUrgent(mk({ order_date: "2026-12-06T08:00:00+00:00" }), TODAY)).toBe(false);
    expect(overdueDays(mk({ order_date: "2026-12-05T08:00:00+00:00" }), TODAY)).toBe(0);
    expect(isUrgent(mk({ order_date: "2026-12-05T08:00:00+00:00" }), TODAY)).toBe(true);
    expect(overdueDays(mk({ order_date: "2026-12-01T08:00:00+00:00" }), TODAY)).toBe(4);
  });
  it("postponed_until wins when present", () => {
    const o = mk({ order_date: "2026-11-01T08:00:00+00:00", postponed_until: "2026-12-09" });
    expect(dueDay(o)).toBe("2026-12-09"); expect(isUrgent(o, TODAY)).toBe(false);
    expect(isUrgent({ ...o, postponed_until: "2026-12-08" }, TODAY)).toBe(true);
  });
});

describe("area identity", () => {
  it("aliased → governorate/area; missing key or governorate → غير مصنّف", () => {
    expect(areaInfo(mk({}))).toMatchObject({ gov: "الغربية", area: "طنطا", classified: true });
    expect(areaInfo(mk({ area_key: null, area_governorate: null, area: "قرية س" }))).toMatchObject({ gov: UNCLASSIFIED, area: "قرية س", classified: false });
    expect(areaInfo(mk({ area_governorate: "" })).gov).toBe(UNCLASSIFIED);
  });
  it("cocgo_my_routes is_aliased=false but governorate known → stays under that governorate (short area kept)", () => {
    expect(areaInfo(mk({}), new Map([["طنطا", route({ is_aliased: false })]]))).toMatchObject({ gov: "الغربية", area: "طنطا", classified: true });
    expect(areaInfo(mk({ area_governorate: "x" }), new Map([["طنطا", route({})]])).gov).toBe("الغربية");
  });
  it("is_aliased=false and no known governorate → غير مصنّف", () => {
    expect(areaInfo(mk({ area_governorate: null, governorate: null }), new Map([["طنطا", route({ is_aliased: false, governorate: "غير محدد" })]])).gov).toBe(UNCLASSIFIED);
    expect(areaInfo(mk({ area_governorate: "غير محدد", governorate: "" }), new Map([["طنطا", route({ is_aliased: false, governorate: "" })]])).gov).toBe(UNCLASSIFIED);
  });
});

describe("grouping + sorting", () => {
  const rows = [
    mk({ order_number: "C", order_date: "2026-12-05T10:00:00+00:00" }),
    mk({ order_number: "A", order_date: "2026-12-01T10:00:00+00:00" }),
    mk({ order_number: "B", order_date: "2026-12-03T10:00:00+00:00" }),
    mk({ order_number: "M1", area: "المنصورة", area_key: "منصوره", area_governorate: "الدقهلية", order_date: "2026-12-08T09:00:00+00:00" }),
    mk({ order_number: "U1", area: "؟", area_key: null, area_governorate: null }),
  ];
  const g = groupOrders(rows, TODAY);
  it("governorate → area, oldest first, unclassified last", () => {
    expect(g.map((x) => x.gov)).toEqual(["الغربية", "الدقهلية", UNCLASSIFIED]);
    expect(g[0].areas[0].orders.map((o) => o.order_number)).toEqual(["A", "B", "C"]);
    expect(g[0].total).toBe(3); expect(g[0].urgent).toBe(3); expect(g[1].urgent).toBe(0);
  });
});

describe("search", () => {
  const o = mk({ order_number: "ORD-20261023-514230", customer_name: "محمد رؤوف", customer_phone: "01022165305", customer_phone2: "+201111222333", area: "المنصورة" });
  it("order number (partial), name, area", () => {
    expect(matchesSearch(o, "514230")).toBe(true); expect(matchesSearch(o, "ord-2026")).toBe(true);
    expect(matchesSearch(o, "رؤوف")).toBe(true); expect(matchesSearch(o, "منصوره")).toBe(true); expect(matchesSearch(o, "طنطا")).toBe(false);
  });
  it("phone partial / with country code / Arabic-Indic digits / second phone", () => {
    expect(matchesSearch(o, "2216")).toBe(true); expect(matchesSearch(o, "01022165305")).toBe(true); expect(matchesSearch(o, "+201022165305")).toBe(true);
    expect(matchesSearch(o, "٠١٠٢٢١")).toBe(true); expect(matchesSearch(o, "1112223")).toBe(true); expect(matchesSearch(o, "99999")).toBe(false);
  });
});

describe("filters", () => {
  const rows = [
    mk({ order_number: "T", order_date: "2026-12-08T08:00:00+00:00", fee_status: "confirmed" }),
    mk({ order_number: "Y", order_date: "2026-12-07T08:00:00+00:00", fee_status: "proposed" }),
    mk({ order_number: "O", order_date: "2026-12-01T08:00:00+00:00", area: "المنصورة", area_key: "منصوره", area_governorate: "الدقهلية" }),
  ];
  const ids = (f: Partial<typeof EMPTY_FILTERS>) => applyFilters(rows, { ...EMPTY_FILTERS, ...f }, TODAY).map((o) => o.order_number);
  it("date chips", () => {
    expect(ids({ date: "today" })).toEqual(["T"]); expect(ids({ date: "yesterday" })).toEqual(["Y"]); expect(ids({ date: "older" })).toEqual(["O"]);
    expect(ids({ date: "pick", pickedDay: "2026-12-01" })).toEqual(["O"]);
  });
  it("«طلبات النهاردة» = registered today; عاجل = 3+ days since registration", () => {
    expect(ids({ todayOnly: true })).toEqual(["T"]); expect(ids({ urgentOnly: true })).toEqual(["O"]);
  });
  it("route + status chips", () => {
    expect(ids({ gov: "الدقهلية" })).toEqual(["O"]); expect(ids({ gov: "الغربية", areaKey: "طنطا" })).toEqual(["T", "Y"]);
    expect(ids({ fee: "confirmed" })).toEqual(["T"]); expect(ids({ fee: "wait_sales" })).toEqual(["Y"]); expect(ids({ fee: "need_fee" })).toEqual(["O"]);
  });
});

describe("t825u: grouping across 4 areas, search by last phone digits, sort, totals", () => {
  const rows = [
    mk({ order_number: "ORD-A1", assignment_id: "a1", area: "الإسماعيلية", area_key: "اسماعيليه", area_governorate: "الإسماعيلية", order_date: "2026-12-06T10:00:00+00:00", remaining_due: 900, customer_phone: "01011112222" }),
    mk({ order_number: "ORD-B1", assignment_id: "b1", area: "طنطا", area_key: "طنطا", area_governorate: "الغربية", order_date: "2026-12-07T10:00:00+00:00", remaining_due: 1500, customer_phone: "01099998529" }),
    mk({ order_number: "ORD-A2", assignment_id: "a2", area: "الإسماعيلية", area_key: "اسماعيليه", area_governorate: "الإسماعيلية", order_date: "2026-12-08T09:00:00+00:00", remaining_due: 300 }),
    mk({ order_number: "ORD-C1", assignment_id: "c1", area: "السنطة", area_key: "سنطه", area_governorate: "الغربية", order_date: "2026-12-05T10:00:00+00:00", remaining_due: 650 }),
    mk({ order_number: "ORD-D1", assignment_id: "d1", area: "المنصورة", area_key: "منصوره", area_governorate: "الدقهلية", order_date: "2026-12-04T10:00:00+00:00", expected_amount: 420 }),
  ];
  it("interleaved locations end up grouped governorate → city, every order once", () => {
    const g = groupOrders(rows, TODAY);
    expect(g.map((x) => x.gov).sort()).toEqual(["الإسماعيلية", "الدقهلية", "الغربية"].sort());
    const ism = g.find((x) => x.gov === "الإسماعيلية")!;
    expect(ism.areas).toHaveLength(1);
    expect(ism.areas[0].orders.map((o) => o.order_number)).toEqual(["ORD-A1", "ORD-A2"]);
    expect(g.find((x) => x.gov === "الغربية")!.areas.map((a) => a.area).sort()).toEqual(["السنطة", "طنطا"].sort());
    expect(g.flatMap((x) => x.areas.flatMap((a) => a.orders)).length).toBe(rows.length);
  });
  it("search: last 4 digits of the phone, order no., customer, city", () => {
    expect(rows.filter((o) => matchesSearch(o, "8529")).map((o) => o.order_number)).toEqual(["ORD-B1"]);
    expect(rows.filter((o) => matchesSearch(o, "٨٥٢٩")).map((o) => o.order_number)).toEqual(["ORD-B1"]);
    expect(rows.filter((o) => matchesSearch(o, "a2")).map((o) => o.order_number)).toEqual(["ORD-A2"]);
    expect(rows.filter((o) => matchesSearch(o, "الاسماعيليه")).length).toBe(2);
    expect(rows.filter((o) => matchesSearch(o, "السنطه")).map((o) => o.order_number)).toEqual(["ORD-C1"]);
  });
  it("sort newest / oldest / amount", () => {
    expect(sortOrders(rows, "newest").map((o) => o.order_number)).toEqual(["ORD-A2", "ORD-B1", "ORD-A1", "ORD-C1", "ORD-D1"]);
    expect(sortOrders(rows, "oldest").map((o) => o.order_number)).toEqual(["ORD-D1", "ORD-C1", "ORD-A1", "ORD-B1", "ORD-A2"]);
    expect(sortOrders(rows, "amount").map((o) => o.order_number)).toEqual(["ORD-B1", "ORD-A1", "ORD-C1", "ORD-D1", "ORD-A2"]);
    expect(sortOrders(rows, "area")).toEqual(rows);
  });
  it("dueAmount uses remaining_due (fallback expected_amount); sumDue totals a section", () => {
    expect(dueAmount(rows[4])).toBe(420);
    expect(sumDue(rows)).toBe(900 + 1500 + 300 + 650 + 420);
  });
});

describe("unlisted areas with a known governorate (orders hidden under «غير مصنّف»)", () => {
  // Shape of the 16 active cocgo orders whose area is not in cocgo_area_aliases (prod, 2026-12-14). Customer data omitted.
  const LONG = "ش السرايا او الصاغه محافظة كفر الشيخ مدينه دسوق الميدان الابراهيمى ش السرايا بجوار عبدالستار ابوليله الصايغ كفر الشيخ";
  const LONG_KEY = "شالسرايااوالصاغهمحافظهكفرالشيخمدينهدسوقالميدانالابراهيميشالسرايابجوارعبدالستارابوليلهالصايغكفرالشيخ";
  const affected: [string, string, string, string, string][] = [
    // order, assignment status, area, area_key, governorate
    ["ORD-20261208-281997", "assigned", "الموقف", "موقف", "الإسكندرية"],
    ["ORD-20261209-375280", "assigned", "موقف", "موقف", "الإسكندرية"],
    ["ORD-20261211-616448", "assigned", "المنشيه", "منشيه", "الإسكندرية"],
    ["ORD-20261209-955389", "assigned", "دماص", "دماص", "الدقهلية"],
    ["ORD-20261209-068772", "assigned", "ابو حماد", "ابوحماد", "الشرقية"],
    ["ORD-20261212-018981", "assigned", "القنايات", "قنايات", "الشرقية"],
    ["ORD-20261211-183966", "assigned", "الغربية طنطا", "غربيهطنطا", "الغربية"],
    ["ORD-20261209-010392", "assigned", "بهتيم", "بهتيم", "القليوبية"],
    ["ORD-20261210-132261", "assigned", "شبرا", "شبرا", "القليوبية"],
    ["ORD-20261211-495566", "assigned", "الباجور", "باجور", "المنوفية"],
    ["ORD-20261211-562519", "assigned", "الشهداء", "شهداء", "المنوفية"],
    ["ORD-20261208-384824", "out_for_delivery", "دمياط القديمه", "دمياطالقديمه", "دمياط"],
    ["ORD-20261210-054926", "assigned", "دمياط القديمه", "دمياطالقديمه", "دمياط"],
    ["ORD-20261213-831578", "assigned", "دمياط او العاشر", "دمياطاوالعاشر", "دمياط"],
    ["ORD-20261208-398212", "out_for_delivery", "الحامول", "حامول", "كفر الشيخ"],
    ["ORD-20261209-838514", "assigned", LONG, LONG_KEY, "كفر الشيخ"],
  ];
  const rows = affected.map(([n, st, area, k, g]) => mk({ order_number: n, assignment_id: n, status: st as CocgoOrder["status"], area, area_key: k, area_governorate: g, governorate: g }));
  const alias = (area: string, k: string, g: string) => route({ area, area_key: k, governorate: g, is_aliased: true });
  const routes = new Map<string, CocgoRouteRow>();
  for (const o of rows) routes.set(o.area_key!, route({ area: o.area!, area_key: o.area_key!, governorate: o.area_governorate!, is_aliased: false }));
  for (const [a, k, g] of [["بيلا", "بيلا", "كفر الشيخ"], ["دسوق", "دسوق", "كفر الشيخ"], ["كفر الشيخ", "كفرالشيخ", "كفر الشيخ"],
    ["طنطا", "طنطا", "الغربية"], ["الغربية (المحافظة فقط)", "غربيه(المحافظهفقط)", "الغربية"], ["دمياط", "دمياط", "دمياط"],
    ["الإسكندرية", "اسكندريه", "الإسكندرية"], ["محرم بك (الإسكندرية)", "محرمبك", "الإسكندرية"], ["شبرا الخيمة", "شبراالخيمه", "القليوبية"]] as const) {
    routes.set(k, alias(a, k, g));
  }
  // «طلباتي» split as in CocgoApp: assigned and not waiting on a sales return decision
  const talabati = rows.filter((o) => o.status === "assigned");

  it("all 16 leave «غير مصنّف» and land under their own governorate", () => {
    const counts: Record<string, number> = {};
    for (const o of rows) {
      const info = areaInfo(o, routes);
      expect(info.gov).toBe(o.area_governorate);
      expect(info.classified).toBe(true);
      counts[info.gov] = (counts[info.gov] ?? 0) + 1;
    }
    expect(counts).toEqual({ "الإسكندرية": 3, "الدقهلية": 1, "الشرقية": 2, "الغربية": 1, "القليوبية": 2, "المنوفية": 2, "دمياط": 3, "كفر الشيخ": 2 });
    expect(groupOrders(rows, TODAY, routes).some((g) => g.gov === UNCLASSIFIED)).toBe(false);
  });

  it("«طلباتي» (14 of the 16): the سيد عوض محمد order appears under كفر الشيخ → دسوق, not as a street-address header", () => {
    expect(talabati).toHaveLength(14);
    const target = talabati.find((o) => o.order_number === "ORD-20261209-838514")!;
    expect(areaInfo(target, routes)).toEqual({ gov: "كفر الشيخ", area: "دسوق", key: "دسوق", classified: true });
    const ks = groupOrders(talabati, TODAY, routes).find((g) => g.gov === "كفر الشيخ")!;
    expect(ks.areas.map((a) => a.area)).toEqual(["دسوق"]);
    expect(ks.areas[0].orders.map((o) => o.order_number)).toEqual(["ORD-20261209-838514"]);
  });

  it("short unlisted areas keep their own name; «الغربية طنطا» joins طنطا? no — kept as written", () => {
    const byNo = Object.fromEntries(rows.map((o) => [o.order_number, areaInfo(o, routes)]));
    expect(byNo["ORD-20261208-398212"]).toMatchObject({ gov: "كفر الشيخ", area: "الحامول" });
    expect(byNo["ORD-20261210-132261"]).toMatchObject({ gov: "القليوبية", area: "شبرا" });
    expect(byNo["ORD-20261211-183966"]).toMatchObject({ gov: "الغربية", area: "الغربية طنطا" });
    expect(byNo["ORD-20261208-281997"].key).toBe(byNo["ORD-20261209-375280"].key);
  });

  it("governorate chip filter matches the grouping", () => {
    const ids = (gov: string) => applyFilters(rows, { ...EMPTY_FILTERS, gov }, TODAY, routes).map((o) => o.order_number);
    expect(ids("كفر الشيخ").sort()).toEqual(["ORD-20261208-398212", "ORD-20261209-838514"]);
    expect(ids("دمياط")).toHaveLength(3);
    expect(ids(UNCLASSIFIED)).toEqual([]);
    expect(applyFilters(rows, { ...EMPTY_FILTERS, gov: "كفر الشيخ", areaKey: "دسوق" }, TODAY, routes).map((o) => o.order_number)).toEqual(["ORD-20261209-838514"]);
  });

  it("governorate / area load summary counts the regrouped orders", async () => {
    const { aggregateLoad } = await import("./loadSummary");
    const ks = groupOrders(talabati, TODAY, routes).find((g) => g.gov === "كفر الشيخ")!;
    expect(aggregateLoad(ks.areas.flatMap((a) => a.orders)).orderCount).toBe(1);
    expect(aggregateLoad(applyFilters(rows, { ...EMPTY_FILTERS, gov: "كفر الشيخ" }, TODAY, routes)).orderCount).toBe(2);
  });

  it("long address with no recognizable city → «مدينة غير محددة» under its governorate", () => {
    const o = mk({ area: "شارع الجمهورية بجوار المسجد الكبير عمارة 5 الدور التالت شقة 9", area_key: "xyz", area_governorate: "كفر الشيخ", governorate: "كفر الشيخ" });
    const rs = new Map(routes); rs.set("xyz", route({ area: o.area!, area_key: "xyz", governorate: "كفر الشيخ", is_aliased: false }));
    expect(areaInfo(o, rs)).toMatchObject({ gov: "كفر الشيخ", area: UNKNOWN_CITY });
    // routes unavailable: still not a street-address header
    expect(areaInfo(o)).toMatchObject({ gov: "كفر الشيخ", area: UNKNOWN_CITY });
  });

  it("routes unavailable: short unlisted areas still use the order governorate", () => {
    expect(areaInfo(rows[14])).toMatchObject({ gov: "كفر الشيخ", area: "الحامول", classified: true });
  });
});
