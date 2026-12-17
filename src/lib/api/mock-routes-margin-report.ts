/**
 * Mock routes — báo cáo biên (BE `MarginReportController`, `/reports/margins/**`, `reporting-margins:READ`). Dòng lấy từ
 * các báo giá mock đã gửi (theo báo giá) / đã chuyển đơn (theo đơn). Vốn, sàn và đề xuất đọc từ `mock-cost-store.ts` (cùng
 * nguồn với kiểm giá của form báo giá): mức đang áp đọc khung tại số thùng của dòng, mức khác tại thùng đầu của nó; dòng /
 * mức không có khung (chưa có giá vốn) không vào báo cáo, như BE chỉ đọc mức đã có khung lúc gửi. Hình dạng đúng
 * `MarginReportResponses`; trường null bị bỏ (`non_null`).
 *
 * - GET /reports/margins/quotes|orders?from&to&salesUserId&customerId&printProductTypeId&zone&belowCostOnly&page&size
 * - GET /reports/margins/summary?basis=…   - GET /reports/margins/quotes|orders/export (XLSX)
 */

import { REPORTING_LIMITS } from "@/constants/reporting";

import { addDays, todayIso, validateRange } from "@/lib/date-range";

import { registerMockRoute } from "./mock-adapter";
import { findWf02Order } from "./mock-contract-orders";
import { MOCK_MARGIN_POLICY, mockBandAt } from "./mock-cost-store";
import { findMockCustomer } from "./mock-customer-store";
import { mockQuotes, priceFor } from "./mock-quote-store";
import { fail, ok, pageOf, queryOf } from "./mock-route-utils";
import { can, forbidden } from "./mock-routes-payment";

import type { MockBand } from "./mock-cost-store";
import type { MockQuote } from "./mock-quote-store";
import type { AxiosRequestConfig } from "axios";

type Basis = "QUOTES" | "ORDERS";
type Zone = "AT_OR_ABOVE_SUGGESTED" | "DISCRETION" | "BELOW_FLOOR" | "BELOW_COST";

const READ = "reporting-margins:READ";
const ZONES: readonly Zone[] = ["AT_OR_ABOVE_SUGGESTED", "DISCRETION", "BELOW_FLOOR", "BELOW_COST"];

const vnDay = (instant: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(instant));
const round2 = (n: number) => Math.round(n * 100) / 100;
const onCost = (margin: number, cost: number) =>
  cost === 0 ? null : round2((margin * 100) / cost);

/** BE `ordering.price_zone_of`: dưới vốn / dưới sàn / trong khung / từ đề xuất. */
function zoneOf(price: number, band: MockBand): Zone {
  if (price < band.unitCost) return "BELOW_COST";
  if (price < band.floor) return "BELOW_FLOOR";
  return price < band.suggested ? "DISCRETION" : "AT_OR_ABOVE_SUGGESTED";
}

function figures(lines: { revenue: number; cost: number }[], rows: number) {
  const revenue = lines.reduce((s, l) => s + l.revenue, 0);
  const cost = lines.reduce((s, l) => s + l.cost, 0);
  return {
    rows,
    lines: lines.length,
    revenue,
    cost,
    marginAmount: revenue - cost,
    marginOnCostPercent: onCost(revenue - cost, cost),
  };
}

function tierView(band: MockBand, minCartons: number, unitPrice: number, applied: boolean) {
  const { unitCost } = band;
  return {
    minCartons,
    unitPrice,
    unitCost,
    floorUnitPrice: band.floor,
    suggestedUnitPrice: band.suggested,
    minMarkupPercent: MOCK_MARGIN_POLICY.minMarkupPercent,
    targetMarkupPercent: MOCK_MARGIN_POLICY.targetMarkupPercent,
    layer: "DEFAULT",
    zone: zoneOf(unitPrice, band),
    applied,
    marginAmount: unitPrice - unitCost,
    marginOnCostPercent: onCost(unitPrice - unitCost, unitCost),
  };
}

function rowOf(quote: MockQuote, basis: Basis) {
  const lines = quote.lines.flatMap((line) => {
    const applied =
      basis === "ORDERS"
        ? (line.acceptedUnitPrice ?? priceFor(line, line.cartons))
        : priceFor(line, line.cartons);
    if (applied === null) return [];
    const cartons = basis === "ORDERS" ? (line.acceptedCartons ?? line.cartons) : line.cartons;
    const units = cartons * line.unitsPerCarton;
    const band = mockBandAt(line.sku, cartons).band;
    if (!band) return [];
    const unitCost = band.unitCost;
    const offered =
      basis === "ORDERS"
        ? line.tiers.filter((t) => t.unitPrice === applied).slice(0, 1)
        : line.tiers;
    return [
      {
        quoteId: quote.id,
        quoteNumber: quote.quoteNumber,
        lineNo: line.lineNo,
        sku: line.sku,
        cartons,
        unitsPerCarton: line.unitsPerCarton,
        units,
        unitPrice: applied,
        unitCost,
        zone: zoneOf(applied, band),
        reversal: false,
        revenue: applied * units,
        cost: unitCost * units,
        marginAmount: (applied - unitCost) * units,
        marginOnCostPercent: onCost(applied - unitCost, unitCost),
        tiers: offered.flatMap((t) => {
          const isApplied = t.unitPrice === applied;
          const tierBand = isApplied ? band : mockBandAt(line.sku, t.minQuantity).band;
          return tierBand ? [tierView(tierBand, t.minQuantity, t.unitPrice, isApplied)] : [];
        }),
      },
    ];
  });
  const order = quote.convertedOrderId ? findWf02Order(quote.convertedOrderId) : undefined;
  return {
    rowId: quote.id,
    kind: "STANDARD",
    rowAt: basis === "ORDERS" ? quote.convertedAt : quote.sentAt,
    quoteId: quote.id,
    quoteNumber: quote.quoteNumber,
    revision: quote.revision,
    quoteStatus: quote.status,
    customerId: quote.customerId,
    customerName: findMockCustomer(quote.customerId)?.fullName ?? null,
    salesUserId: quote.createdBy,
    sentAt: quote.sentAt,
    orderId: quote.convertedOrderId,
    orderNumber: order?.orderNumber ?? null,
    orderStatus: order?.status ?? null,
    convertedAt: quote.convertedAt,
    belowCost: lines.some((l) => l.tiers.some((t) => t.zone === "BELOW_COST")),
    totals: figures(lines, lines.length > 0 ? 1 : 0),
    lines,
    reviews: [],
  };
}

type Row = ReturnType<typeof rowOf>;

function matching(
  config: AxiosRequestConfig,
  basis: Basis,
): { rows: Row[]; from: string; to: string } | { error: true } {
  const q = queryOf(config);
  const to = q.get("to") ?? todayIso();
  const from = q.get("from") ?? addDays(to, -(REPORTING_LIMITS.defaultRangeDays - 1));
  if (validateRange({ from, to }) !== null) return { error: true };
  const zone = q.get("zone");
  const rows = mockQuotes()
    .filter((quote) =>
      basis === "ORDERS"
        ? quote.convertedAt && quote.convertedOrderId
        : quote.sentAt && quote.status !== "DRAFT",
    )
    .map((quote) => rowOf(quote, basis))
    .filter((row) => row.rowAt && vnDay(row.rowAt) >= from && vnDay(row.rowAt) <= to)
    .filter((row) => !q.get("salesUserId") || row.salesUserId === q.get("salesUserId"))
    .filter((row) => !q.get("customerId") || row.customerId === q.get("customerId"))
    // Mock SKUs have no print product type: a type filter matches nothing (BE: only rows with one)
    .filter(() => !q.get("printProductTypeId"))
    .filter((row) => !zone || row.lines.some((l) => l.tiers.some((t) => t.zone === zone)))
    .filter((row) => q.get("belowCostOnly") !== "true" || row.belowCost)
    .sort((a, b) => (b.rowAt ?? "").localeCompare(a.rowAt ?? ""));
  return { rows, from, to };
}

const badPeriod = () =>
  fail(400, "VALIDATION_FAILED", "The period is at most 366 days", [
    { field: "to", message: "at most 366 days" },
  ]);

function list(basis: Basis) {
  return async (config: AxiosRequestConfig) => {
    if (!(await can(READ))) return forbidden();
    const found = matching(config, basis);
    if ("error" in found) return badPeriod();
    const q = queryOf(config);
    const page = pageOf(found.rows, Number(q.get("page") ?? 0), Number(q.get("size") ?? 20));
    return ok({ basis, from: found.from, to: found.to, rows: page });
  };
}

function group<K>(rows: Row[], keyOf: (row: Row) => K) {
  const map = new Map<K, Row[]>();
  for (const row of rows) map.set(keyOf(row), [...(map.get(keyOf(row)) ?? []), row]);
  return [...map].map(([key, rs]) => ({
    key,
    figures: figures(
      rs.flatMap((r) => r.lines),
      rs.length,
    ),
  }));
}

async function summary(config: AxiosRequestConfig) {
  if (!(await can(READ))) return forbidden();
  const basis: Basis = queryOf(config).get("basis") === "ORDERS" ? "ORDERS" : "QUOTES";
  const found = matching(config, basis);
  if ("error" in found) return badPeriod();
  const lines = found.rows.flatMap((r) => r.lines);
  const byZone = ZONES.flatMap((zone) => {
    const inZone = lines.filter((l) => l.zone === zone);
    return inZone.length
      ? [
          {
            zone,
            figures: figures(
              inZone,
              found.rows.filter((r) => r.lines.some((l) => l.zone === zone)).length,
            ),
          },
        ]
      : [];
  });
  const tiersByZone = ZONES.flatMap((zone) => {
    const tiers = lines.flatMap((l) => l.tiers).filter((t) => t.zone === zone).length;
    const rows = found.rows.filter((r) =>
      r.lines.some((l) => l.tiers.some((t) => t.zone === zone)),
    ).length;
    return tiers ? [{ zone, tiers, rows }] : [];
  });
  return ok({
    basis,
    from: found.from,
    to: found.to,
    total: figures(lines, found.rows.length),
    byZone,
    tiersByZone,
    bySales: group(found.rows, (r) => r.salesUserId).map(({ key, figures: f }) => ({
      salesUserId: key,
      figures: f,
    })),
    byProductType: lines.length ? [{ figures: figures(lines, found.rows.length) }] : [],
    plateCostBorneByCompany: basis === "ORDERS" ? 0 : null,
  });
}

function exportFile(basis: Basis) {
  return async (config: AxiosRequestConfig) => {
    if (!(await can(READ))) return forbidden();
    const found = matching(config, basis);
    if ("error" in found) return badPeriod();
    const csv = [
      "Số,SKU,Doanh thu,Giá vốn",
      ...found.rows.flatMap((r) =>
        r.lines.map((l) => `${r.quoteNumber},${l.sku},${l.revenue},${l.cost}`),
      ),
    ].join("\n");
    const name = `margin-report-${basis.toLowerCase()}-mock.xlsx`;
    const type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    return {
      status: 200,
      data: new Blob([csv], { type }),
      headers: { "content-type": type, "content-disposition": `attachment; filename="${name}"` },
    };
  };
}

export function registerMarginReportMockRoutes(): void {
  registerMockRoute("GET", "/reports/margins/quotes", list("QUOTES"));
  registerMockRoute("GET", "/reports/margins/orders", list("ORDERS"));
  registerMockRoute("GET", "/reports/margins/summary", summary);
  registerMockRoute("GET", "/reports/margins/quotes/export", exportFile("QUOTES"));
  registerMockRoute("GET", "/reports/margins/orders/export", exportFile("ORDERS"));
}
