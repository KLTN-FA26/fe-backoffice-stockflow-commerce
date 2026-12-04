/**
 * Báo cáo lãi / lỗ vận chuyển (VC-15, quyết định chủ dự án 04/12/2026): chỉ `reporting-freight-pnl` (QLKD, Kế toán,
 * Admin) — kỳ theo tháng ký hợp đồng (gửi BE YYYY-MM), tổng của bộ lọc (có thể vắng), thứ tự của BE (sắp xếp theo cột BE
 * nhận), dòng lỗ có nhãn, link sang thẻ lãi / lỗ của đơn, lý do "chưa ra giá" và lỗi 400 / 404 bằng tiếng Việt.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FREIGHT_PNL_PERMISSIONS } from "@/constants/permissions";
import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";

import { FreightPnlReport } from "..";
import { freightPnlResponseSchema } from "../schemas";
import { freightPnlQuery, lastDayOf, notPricedText, resolveMonths } from "../selectors";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { FreightPnlRow } from "../types";

afterEach(() => vi.restoreAllMocks());

const API = "/reports/freight-pnl";
const PNL: PermissionCode[] = [FREIGHT_PNL_PERMISSIONS.viewPage, FREIGHT_PNL_PERMISSIONS.read];
const row = (over: Record<string, unknown>) => ({
  orderId: "0f000000-0000-4000-8000-000000000001",
  orderNumber: "SO-1",
  customerId: "cus-1",
  customerName: "Công ty An Phát",
  quoteRevision: 2,
  budgetStatus: "PRICED",
  contingencyPercent: 10,
  shippingFeeCharged: 3_200_000,
  vehicleCost: 2_600_000,
  vehicleBudget: 2_860_000,
  distanceFee: 3_250_000,
  margin: 340_000,
  marginPercent: 11.89,
  contractSignedOn: "2026-12-02",
  ...over,
});
const PROFIT = row({});
const LOSS = row({
  orderId: "0f000000-0000-4000-8000-000000000002",
  orderNumber: "SO-2",
  shippingFeeCharged: 1_800_000,
  vehicleBudget: 2_090_000,
  margin: -290_000,
  marginPercent: -13.88,
});
// BE bỏ trường null (non_null): đơn chưa ra giá không có ngân sách / lãi lỗ
const NOT_PRICED = {
  orderId: "0f000000-0000-4000-8000-000000000003",
  orderNumber: "SO-3",
  budgetStatus: "NOT_PRICED",
  notPricedReason: "TOO_MANY_CARTONS",
  shippingFeeCharged: 2_000_000,
};
const TOTALS = {
  shippingFeeCharged: 7_000_000,
  vehicleCost: 4_500_000,
  vehicleBudget: 4_950_000,
  margin: 50_000,
  marginPercent: 1.01,
  orders: 3,
};
const report = (rows: unknown[], totals: unknown = TOTALS) => ({
  from: "2026-12",
  to: "2026-12",
  totals,
  rows: bePage(rows),
});
const paramsOf = (spy: ReturnType<typeof mockApi>["get"]) =>
  spy.mock.calls
    .filter(([url]) => url === API)
    .map(([, config]) => Object.fromEntries((config as { params: URLSearchParams }).params));

describe("Lãi / lỗ vận chuyển — kỳ, tham số, thứ tự (thuần)", () => {
  it("thiếu tháng trên URL → tháng này giờ Việt Nam; ngược / quá 12 tháng → lỗi, không đổi ngầm", () => {
    expect(resolveMonths(null, null, "2026-12-04")).toEqual({
      months: { from: "2026-12", to: "2026-12" },
      range: { from: "2026-12-01", to: "2026-12-31" },
      error: null,
    });
    expect(resolveMonths("2026-12", "2026-11", "2026-12-04").error).toBe("reversed");
    expect(resolveMonths("2025-11", "2026-12", "2026-12-04").error).toBe("tooLong");
    expect(resolveMonths("2026-01", "2026-12", "2026-12-04").error).toBeNull();
    expect(resolveMonths("2026-13", null, "2026-12-04").error).toBe("invalid");
    expect(lastDayOf("2028-02")).toBe("2028-02-29");
  });

  it("gửi kỳ theo THÁNG (YYYY-MM), trang; sort chỉ khi là cột BE nhận — vắng thì BE xếp lỗ nặng nhất trước", () => {
    const months = { from: "2026-11", to: "2026-12" };
    expect(Object.fromEntries(freightPnlQuery(months, { page: 1, size: 15 }))).toEqual({
      from: "2026-11",
      to: "2026-12",
      page: "1",
      size: "15",
    });
    const sorted = freightPnlQuery(months, { page: 0, size: 15, sort: "contractSignedOn,desc" });
    expect(sorted.get("sort")).toBe("contractSignedOn,desc");
    expect(freightPnlQuery(months, { page: 0, size: 15, sort: "customer,asc" }).has("sort")).toBe(
      false,
    );
  });

  it("giữ thứ tự BE (không xếp lại trong trang); ngày ký hợp đồng; lý do chưa ra giá bằng tiếng Việt", () => {
    const page = freightPnlResponseSchema.parse(report([NOT_PRICED, PROFIT, LOSS]));
    expect(page.items.map((r: FreightPnlRow) => r.orderNumber)).toEqual(["SO-3", "SO-1", "SO-2"]);
    expect(page.items[1]?.contractSignedOn).toBe("2026-12-02");
    expect(notPricedText(page.items[0] as FreightPnlRow)).toBe(
      "Chưa ra giá: một đợt quá 3.000 thùng, không ước tính",
    );
    expect(notPricedText({ notPricedReason: null, vehicleBudget: null })).toBe(
      "Gửi báo giá khi chưa có ngân sách xe",
    );
  });

  it("schema: lý do lạ → UNKNOWN (vẫn hiện dòng); totals vắng → null; tổng chỉ có số đơn → các số khác null", () => {
    const parsed = freightPnlResponseSchema.parse(
      report([{ ...NOT_PRICED, notPricedReason: "LATER_CODE" }]),
    );
    expect(parsed.items[0]?.notPricedReason).toBe("UNKNOWN");
    expect(freightPnlResponseSchema.parse({ from: "a", to: "b", rows: bePage([]) }).totals).toBe(
      null,
    );
    const unpriced = freightPnlResponseSchema.parse(
      report([NOT_PRICED], { shippingFeeCharged: 2_000_000, orders: 1 }),
    ).totals;
    expect([unpriced?.vehicleBudget, unpriced?.margin, unpriced?.marginPercent]).toEqual([
      null,
      null,
      null,
    ]);
  });
});

describe("Lãi / lỗ vận chuyển — màn", () => {
  it("Kế toán: gọi BE theo tháng trên URL, ô tổng, dòng lỗ có nhãn và link tới thẻ của đơn", async () => {
    const api = mockApi(
      "ACCOUNTANT",
      { get: { [API]: () => report([LOSS, PROFIT, NOT_PRICED]) } },
      { extra: PNL },
    );
    renderScreen(<FreightPnlReport />, "ACCOUNTANT", "?fromMonth=2026-11&toMonth=2026-12");
    const lossLink = await screen.findByRole("link", { name: "SO-2" });
    expect(lossLink).toHaveAttribute(
      "href",
      "/admin/orders/0f000000-0000-4000-8000-000000000002?tab=contract#order-freight-margin",
    );
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows[0]).toHaveTextContent("SO-2");
    expect(within(rows[0] as HTMLElement).getByText("Vượt ngân sách")).toBeInTheDocument();
    expect(rows[2]).toHaveTextContent("Chưa ra giá: một đợt quá 3.000 thùng, không ước tính");
    const tiles = screen.getByRole("region", { name: "Tổng của kỳ đang lọc" });
    expect(within(tiles).getByText("Thu khách").parentElement?.parentElement).toHaveTextContent(
      "7.000.000",
    );
    expect(within(tiles).getByText("3 đơn trong kỳ")).toBeInTheDocument();
    // Vòng kiểm 3 (M3): ô "thu − chi phí xe ước tính" riêng với ô chênh lệch so với ngân sách
    expect(within(tiles).getByText("Thu − chi phí xe ước tính")).toBeInTheDocument();
    expect(within(tiles).getByText("Chênh lệch so với ngân sách xe")).toBeInTheDocument();
    expect(within(tiles).queryByText("Lãi / lỗ")).toBeNull();
    expect(paramsOf(api.get)[0]).toEqual({
      from: "2026-11",
      to: "2026-12",
      page: "0",
      size: "15",
    });
    expect(screen.getByText("Vì sao có đơn “chưa ra giá”?")).toBeInTheDocument();
    expect(screen.getByText(/Kỳ tính theo tháng ký hợp đồng/)).toBeInTheDocument();
    expect(rows[0]).toHaveTextContent("02/12/2026");
  });

  it("bấm tiêu đề cột BE sắp xếp được → gửi sort của cột đó", async () => {
    const api = mockApi("ACCOUNTANT", { get: { [API]: () => report([PROFIT]) } }, { extra: PNL });
    renderScreen(<FreightPnlReport />, "ACCOUNTANT");
    await screen.findByRole("link", { name: "SO-1" });
    await userEvent.click(screen.getByRole("button", { name: /Ngày ký hợp đồng/ }));
    await vi.waitFor(() =>
      expect(paramsOf(api.get).some((p) => p.sort?.startsWith("contractSignedOn,"))).toBe(true),
    );
  });

  it("totals vắng → không có ô tổng, bảng vẫn hiện", async () => {
    mockApi(
      "ACCOUNTANT",
      { get: { [API]: () => ({ ...report([PROFIT]), totals: undefined }) } },
      {
        extra: PNL,
      },
    );
    renderScreen(<FreightPnlReport />, "ACCOUNTANT");
    expect(await screen.findByRole("link", { name: "SO-1" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Tổng của kỳ đang lọc" })).toBeNull();
  });

  it("400 kỳ sai → câu của BE; 404 khách không còn → câu hướng dẫn bỏ lọc", async () => {
    mockApi(
      "ACCOUNTANT",
      {
        get: {
          [API]: () => {
            throw apiError(400, "VALIDATION_FAILED", undefined, "Kỳ báo cáo tối đa 12 tháng.");
          },
        },
      },
      { extra: PNL },
    );
    renderScreen(<FreightPnlReport />, "ACCOUNTANT");
    expect(await screen.findByText(/Kỳ báo cáo tối đa 12 tháng\./)).toBeInTheDocument();
  });

  it("404 CUSTOMER_NOT_FOUND → nói bỏ lọc khách", async () => {
    mockApi(
      "ACCOUNTANT",
      {
        get: {
          [API]: () => {
            throw apiError(404, "CUSTOMER_NOT_FOUND");
          },
        },
      },
      { extra: PNL },
    );
    renderScreen(<FreightPnlReport />, "ACCOUNTANT", "?customerId=cus-x");
    expect(await screen.findByText(/bỏ lọc khách rồi xem lại/)).toBeInTheDocument();
  });

  it("Quản lý kinh doanh: xem được", async () => {
    mockApi("SALES_MANAGER", { get: { [API]: () => report([PROFIT]) } }, { extra: PNL });
    renderScreen(<FreightPnlReport />, "SALES_MANAGER");
    expect(await screen.findByRole("link", { name: "SO-1" })).toBeInTheDocument();
  });

  it("kỳ không có đơn → trạng thái rỗng có một câu hướng dẫn, không có ô tổng", async () => {
    mockApi(
      "ACCOUNTANT",
      { get: { [API]: () => report([], { ...TOTALS, orders: 0 }) } },
      { extra: PNL },
    );
    renderScreen(<FreightPnlReport />, "ACCOUNTANT");
    expect(await screen.findByText("Chưa có đơn nào trong kỳ")).toBeInTheDocument();
    expect(screen.getByText(/Chọn kỳ khác hoặc bỏ lọc khách/)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Tổng của kỳ đang lọc" })).toBeNull();
  });

  it("Sale (chỉ có % dự phòng, không có reporting-freight-pnl) → bị chặn, không gọi BE", async () => {
    const api = mockApi(
      "SALES_STAFF",
      { get: { [API]: () => report([PROFIT]) } },
      { extra: ["sales-freight-budget-settings:READ"] },
    );
    renderScreen(<FreightPnlReport />, "SALES_STAFF");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(paramsOf(api.get)).toHaveLength(0);
  });

  it("kỳ quá 12 tháng → cảnh báo, không gọi BE", async () => {
    const api = mockApi("ACCOUNTANT", { get: { [API]: () => report([PROFIT]) } }, { extra: PNL });
    renderScreen(<FreightPnlReport />, "ACCOUNTANT", "?fromMonth=2025-01&toMonth=2026-12");
    expect(await screen.findByText(/dài hơn 12 tháng/)).toBeInTheDocument();
    expect(paramsOf(api.get)).toHaveLength(0);
  });
});
