import { describe, expect, it } from "vitest";
import type { CocgoOrder, CocgoRouteRow } from "./api";
import {
  DUE_AFTER_DAYS, EMPTY_FILTERS, UNCLASSIFIED, addDays, applyFilters, areaInfo, cairoDay, diffDays, dueDay, groupOrders, isUrgent, matchesSearch, overdueDays,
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
  it("cocgo_my_routes is_aliased=false → غير مصنّف", () => {
    expect(areaInfo(mk({}), new Map([["طنطا", route({ is_aliased: false })]])).gov).toBe(UNCLASSIFIED);
    expect(areaInfo(mk({ area_governorate: "x" }), new Map([["طنطا", route({})]])).gov).toBe("الغربية");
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
