/**
 * Mock routes — báo cáo bán hàng (`/reports/*`, BE PR #170). Số liệu sinh tất định theo ngày (không
 * dùng `mock-data.ts`) nhưng đúng hình dạng hợp đồng: từng ngày đủ dòng (zero-fill), top SKU xếp theo
 * doanh thu, mọi trạng thái đơn kể cả ON_HOLD, `*ChangePercent` bỏ khi kỳ trước bằng 0.
 */
import { REPORTING_API, REPORTING_LIMITS, REPORT_ORDER_STATUS_TO_FE } from "@/constants/reporting";

import { addDays, inclusiveDays, todayIso, validateRange } from "@/lib/date-range";

import { registerMockRoute } from "./mock-adapter";
import { beError, beOk } from "./mock-routes-purchase-orders-store";
import { registerWarehouseFloorMockRoutes } from "./mock-routes-warehouse-floor";

import type { AxiosRequestConfig } from "axios";
import type { DateRange } from "@/lib/date-range";

const CURRENCY = "VND";
const AVG_ORDER_VALUE = 1_250_000;

function paramsOf(config: AxiosRequestConfig): URLSearchParams {
  return new URLSearchParams(config.url?.split("?")[1] ?? "");
}

/** Default: last 30 days ending today (Asia/Ho_Chi_Minh). */
function rangeOf(config: AxiosRequestConfig): DateRange {
  const q = paramsOf(config);
  const to = q.get("to") ?? todayIso();
  return { from: q.get("from") ?? addDays(to, -(REPORTING_LIMITS.defaultRangeDays - 1)), to };
}

// Deterministic pseudo-random 0..1 per day so reloads show the same chart.
function noise(day: string): number {
  let h = 0;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) % 1009;
  return (h % 100) / 100;
}

function dailyRows(range: DateRange) {
  return Array.from({ length: inclusiveDays(range) }, (_, i) => {
    const day = addDays(range.from, i);
    const ordersCount = Math.floor(noise(day) * 14); // zero-filled days included
    return { day, ordersCount, revenue: ordersCount * AVG_ORDER_VALUE, currency: CURRENCY };
  });
}

function totals(range: DateRange) {
  const rows = dailyRows(range);
  const ordersCount = rows.reduce((sum, r) => sum + r.ordersCount, 0);
  const revenue = rows.reduce((sum, r) => sum + r.revenue, 0);
  return {
    ordersCount,
    revenue,
    averageOrderValue: ordersCount === 0 ? 0 : Math.round(revenue / ordersCount),
  };
}

function change(current: number, previous: number): number | undefined {
  return previous === 0 ? undefined : Math.round(((current - previous) / previous) * 1000) / 10;
}

function invalid(range: DateRange) {
  return validateRange(range)
    ? beError(400, "VALIDATION_FAILED", "Khoảng ngày không hợp lệ (tối đa 366 ngày, from ≤ to)")
    : null;
}

// Vòng kiểm 3 M4: hàng của doanh nghiệp này là ly, hộp, túi in theo thiết kế của khách — không còn áo / quần mẫu cũ
const CATALOG: readonly { sku: string; productName?: string; unit: number }[] = [
  { sku: "LY-GIAY-DEMO-12OZ-XANH", productName: "Ly giấy 12 oz in logo xanh", unit: 1_150_000 },
  { sku: "LY-GIAY-DEMO-12OZ-TSM", productName: "Ly giấy 12 oz Trà Sữa Mây", unit: 1_200_000 },
  { sku: "LY-NHUA-PET-16OZ-01", productName: "Ly nhựa PET 16 oz in 1 màu", unit: 980_000 },
  { sku: "HOP-GIAY-KRAFT-750", productName: "Hộp giấy kraft 750 ml in logo", unit: 1_450_000 },
  { sku: "TUI-GIAY-QUAI-XOAN-02", unit: 760_000 }, // no name -> FE falls back to the SKU
  { sku: "NAP-LY-90-PS", productName: "Nắp ly phi 90", unit: 320_000 },
];

function topProducts(range: DateRange, limit: number) {
  const days = inclusiveDays(range);
  return CATALOG.map((item, i) => {
    const quantitySold = Math.max(0, Math.round(days * (6 - i) * (0.6 + noise(item.sku))));
    return {
      sku: item.sku,
      productName: item.productName,
      quantitySold,
      revenue: quantitySold * item.unit,
    };
  })
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
}

export function registerReportMockRoutes(): void {
  registerWarehouseFloorMockRoutes();
  registerMockRoute("GET", REPORTING_API.salesDaily, (config) => {
    const range = rangeOf(config);
    return invalid(range) ?? beOk(dailyRows(range));
  });

  registerMockRoute("GET", REPORTING_API.topProducts, (config) => {
    const range = rangeOf(config);
    const limit = Number(paramsOf(config).get("limit") ?? REPORTING_LIMITS.topProductsLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return beError(400, "VALIDATION_FAILED", "limit phải từ 1 đến 100");
    }
    return invalid(range) ?? beOk(topProducts(range, limit));
  });

  registerMockRoute("GET", REPORTING_API.orderStatusCounts, () =>
    beOk(
      Object.keys(REPORT_ORDER_STATUS_TO_FE).map((status, i) => ({
        status,
        count: status === "DRAFT" ? 0 : (i * 7 + 3) % 23,
      })),
    ),
  );

  registerMockRoute("GET", REPORTING_API.summary, (config) => {
    const range = rangeOf(config);
    const bad = invalid(range);
    if (bad) return bad;
    const days = inclusiveDays(range);
    const previous = { from: addDays(range.from, -days), to: addDays(range.from, -1) };
    const current = totals(range);
    const before = totals(previous);
    return beOk({
      ...range,
      previousFrom: previous.from,
      previousTo: previous.to,
      currency: CURRENCY,
      current,
      previous: before,
      ordersChangePercent: change(current.ordersCount, before.ordersCount),
      revenueChangePercent: change(current.revenue, before.revenue),
      averageOrderValueChangePercent: change(current.averageOrderValue, before.averageOrderValue),
    });
  });

  registerMockRoute("POST", REPORTING_API.rebuild, (config) => {
    const range = rangeOf(config);
    const bad = invalid(range);
    if (bad) return bad;
    const { ordersCount } = totals(range);
    return beOk({
      ...range,
      days: inclusiveDays(range),
      ordersSeen: ordersCount,
      ordersCounted: ordersCount,
    });
  });
}
