import { beforeAll, describe, expect, it, vi } from "vitest";

import { marginRowsReportSchema, marginSummarySchema } from "@/features/margin-report/schemas";

import { resolveMockRoute } from "./mock-adapter";
import { mockBandAt } from "./mock-cost-store";
import { XANH_SKU } from "./mock-quote-seed";
import { registerMarginReportMockRoutes } from "./mock-routes-margin-report";

const grants = vi.hoisted(() => ({ allowed: true }));
vi.mock("./mock-routes-payment", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./mock-routes-payment")>()),
  can: vi.fn(async () => grants.allowed),
}));

beforeAll(() => registerMarginReportMockRoutes());

async function call(url: string) {
  const route = resolveMockRoute("GET", url);
  if (!route) throw new Error(`no mock for ${url}`);
  return (await route.handler({ url, method: "get" })) as { status: number; data: unknown };
}

describe("mock /reports/margins — đúng hợp đồng MarginReportResponses", () => {
  it("danh sách theo báo giá / theo đơn và số tổng parse được bằng schema của màn", async () => {
    const quotes = await call("/reports/margins/quotes?page=0&size=20");
    expect(quotes.status).toBe(200);
    expect(marginRowsReportSchema.safeParse(quotes.data).success).toBe(true);
    const orders = await call("/reports/margins/orders");
    expect(marginRowsReportSchema.parse(orders.data).basis).toBe("ORDERS");
    const total = await call("/reports/margins/summary?basis=ORDERS");
    expect(marginSummarySchema.parse(total.data).plateCostBorneByCompany).toBe(0);
    const quoteTotal = marginSummarySchema.parse((await call("/reports/margins/summary")).data);
    expect(quoteTotal.basis).toBe("QUOTES");
    expect(quoteTotal.plateCostBorneByCompany).toBeUndefined();
  });

  it("vốn / sàn / đề xuất lấy từ mock-cost-store (cùng số với kiểm giá của form báo giá)", async () => {
    const page = marginRowsReportSchema.parse((await call("/reports/margins/quotes")).data);
    const line = page.items.flatMap((row) => row.lines).find((item) => item.sku === XANH_SKU);
    if (!line) throw new Error("seed quote with the XANH SKU is not in the report");
    const band = mockBandAt(XANH_SKU, line.cartons).band;
    expect(line.unitCost).toBe(band?.unitCost);
    const applied = line.tiers.find((tier) => tier.applied);
    expect([applied?.floorUnitPrice, applied?.suggestedUnitPrice]).toEqual([
      band?.floor,
      band?.suggested,
    ]);
  });

  it("lọc loại in → không dòng nào (SKU mock không có loại); kỳ quá 366 ngày → 400; không quyền → 403", async () => {
    const typed = marginRowsReportSchema.parse(
      (await call("/reports/margins/quotes?printProductTypeId=pt-1")).data,
    );
    expect(typed.items).toEqual([]);
    expect((await call("/reports/margins/quotes?from=2025-01-01&to=2026-12-18")).status).toBe(400);
    grants.allowed = false;
    expect((await call("/reports/margins/summary")).status).toBe(403);
    expect((await call("/reports/margins/orders/export")).status).toBe(403);
    grants.allowed = true;
  });

  it("xuất file trả XLSX kèm tên file", async () => {
    const file = (await call("/reports/margins/quotes/export")) as {
      status: number;
      data: unknown;
      headers: Record<string, string>;
    };
    expect(file.status).toBe(200);
    expect(file.data).toBeInstanceOf(Blob);
    expect(file.headers["content-disposition"]).toContain(".xlsx");
  });
});
