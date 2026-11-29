/**
 * Sales shipping estimate (HOP-DONG-API-2 §C5, E-BO2 / E-BO3; QUYET-DINH C4): the box beside the quote's fees and the
 * card on the quote detail. Internal only; gated by `sales-quote-shipping-estimates:CREATE` / `:READ`.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { CUSTOMER_ID, QUOTE_ID, SKU } from "../__fixtures__/quote-ds02";
import { emptyQuoteForm } from "../form-body";
import { QuoteShippingEstimateBox } from "../components/shipping-estimate/QuoteShippingEstimateBox";
import { QuoteShippingEstimateCard } from "../components/shipping-estimate/QuoteShippingEstimateCard";

import type { TestRole } from "@/test/api-screen";
import type { QuoteFormValues } from "../types";

afterEach(() => vi.restoreAllMocks());

const TOTALS_URL = "/quote-shipping-estimates/totals";
const VEHICLES_URL = "/quote-shipping-estimates/vehicles";
const SE3_URL = `/quotes/${QUOTE_ID}/shipping-estimates`;
const OTHER_SKU = "LY-GIAY-DEMO-16OZ-DO";
const NOTE = "Tham khảo nội bộ. Kho xếp xe thực tế và có thể ghép đơn khác.";

const totals = (cartons: number, missing: { sku: string; reason: string }[] = []) => ({
  cartons,
  volumeM3: 1.2,
  weightKg: 300,
  lines: [{ sku: SKU, cartons, volumeM3: 1.2, weightKg: 300, estimable: true }],
  missing,
});
const option = (name: string, vehicles: number, fill: number, price: number | null) => ({
  vehicleTypeId: `vt-${name}`,
  code: name,
  name,
  vehicles,
  lastVehicleFillPercent: fill,
  unplacedCartons: 0,
  rentalPrice: price,
  currency: price === null ? null : "VND",
  budgetExhausted: false,
});
const VEHICLES = {
  estimateId: "e-1",
  quoteId: QUOTE_ID,
  plannedDeliveryBatches: 3,
  totals: totals(60),
  whole: [option("Xe tải 1,5 tấn", 2, 40, 1_800_000), option("Xe tải 5 tấn", 1, 70, null)],
  perBatch: [option("Xe tải 1,5 tấn", 1, 15, 900_000)],
  perBatchTotals: { cartons: 20, volumeM3: 0.4, weightKg: 100 },
  computedAt: "2026-11-30T03:00:00Z",
  computedByName: "Trần Sales",
};

/** The quote form's relevant part: line 1's SKU is chosen, its cartons typed by the test. */
function Harness({ quoteId, batches = "" }: { quoteId?: string; batches?: string }) {
  const form = useForm<QuoteFormValues>({
    defaultValues: {
      ...emptyQuoteForm(CUSTOMER_ID),
      plannedDeliveryBatches: batches,
      lines: [
        { sku: SKU, cartons: "", hasCustomerPrice: false, tiers: [] },
        { sku: "", cartons: "5", hasCustomerPrice: false, tiers: [] },
      ],
    },
  });
  return (
    <form>
      <label htmlFor="cartons">Số thùng dòng 1</label>
      <input id="cartons" {...form.register("lines.0.cartons")} />
      <QuoteShippingEstimateBox form={form} quoteId={quoteId} />
    </form>
  );
}

const totalsCalls = (api: ReturnType<typeof mockApi>) =>
  api.post.mock.calls.filter(([url]) => url === TOTALS_URL);

function renderBox(
  role: TestRole = "SALES_STAFF",
  routes: Record<string, (params: unknown, body?: unknown) => unknown> = {},
  props: { quoteId?: string; batches?: string } = {},
) {
  const api = mockApi(role, {
    post: {
      [TOTALS_URL]: (_p, body) =>
        totals((body as { lines: { cartons: number }[] }).lines[0]?.cartons ?? 0),
      ...routes,
    },
  });
  renderScreen(<Harness {...props} />, role);
  return api;
}

describe("Ô ước lượng vận chuyển trên form báo giá (E-BO2)", () => {
  it("chờ 400 ms sau lần gõ cuối mới gọi SE1 — một lần, với số thùng cuối; dòng chưa có SKU không gửi", async () => {
    const api = renderBox();
    const user = userEvent.setup();
    expect(await screen.findByText("Chọn SKU và nhập số thùng để ước lượng.")).toBeVisible();
    await user.type(screen.getByLabelText("Số thùng dòng 1"), "60");
    expect(await screen.findByText("60 thùng · 1,200 m³ · 300,0 kg")).toBeVisible();
    expect(totalsCalls(api)).toHaveLength(1);
    expect(totalsCalls(api)[0]?.[1]).toEqual({ lines: [{ sku: SKU, cartons: 60 }] });
    expect(screen.getByText(NOTE)).toBeVisible();
  });

  it("SKU chưa ước lượng được được liệt kê kèm lý do", async () => {
    renderBox("SALES_STAFF", {
      [TOTALS_URL]: () =>
        totals(60, [
          { sku: OTHER_SKU, reason: "NO_CARTON_SIZE" },
          { sku: "LY-LA", reason: "SOMETHING_NEW" },
        ]),
    });
    await userEvent.type(screen.getByLabelText("Số thùng dòng 1"), "60");
    const missing = await screen.findByRole("list", { name: "chưa ước lượng được" });
    expect(screen.getByText("2 SKU chưa ước lượng được:")).toBeVisible();
    expect(within(missing).getByText(OTHER_SKU).parentElement).toHaveTextContent(
      "thùng thiếu kích thước hoặc khối lượng",
    );
    expect(within(missing).getByText("LY-LA").parentElement).toHaveTextContent(
      "chưa đủ dữ liệu thùng",
    );
  });

  it("“Ước lượng số xe” gửi SE2 kèm quoteId và số đợt; hiện bảng xe cả đơn và khối mỗi đợt khi N > 1", async () => {
    const api = renderBox(
      "SALES_STAFF",
      { [VEHICLES_URL]: () => VEHICLES },
      {
        quoteId: QUOTE_ID,
        batches: "3",
      },
    );
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Số thùng dòng 1"), "60");
    await screen.findByText("60 thùng · 1,200 m³ · 300,0 kg");
    await user.click(screen.getByRole("button", { name: "Ước lượng số xe" }));
    const whole = await screen.findByRole("table", { name: "Cả đơn — ước lượng" });
    expect(api.post).toHaveBeenCalledWith(VEHICLES_URL, {
      quoteId: QUOTE_ID,
      plannedDeliveryBatches: 3,
      lines: [{ sku: SKU, cartons: 60 }],
    });
    for (const header of ["Loại xe", "Số xe", "Độ đầy xe cuối", "Giá thuê tham khảo"])
      expect(within(whole).getByRole("columnheader", { name: header })).toBeInTheDocument();
    const row = within(whole).getByRole("row", { name: /Xe tải 1,5 tấn/ });
    expect(row).toHaveTextContent("40%");
    expect(row).toHaveTextContent("1.800.000");
    expect(within(whole).getByRole("row", { name: /Xe tải 5 tấn/ })).toHaveTextContent("—");
    const perBatch = screen.getByRole("region", { name: "Mỗi đợt (chia đều) — ước lượng" });
    expect(within(perBatch).getByText("20 thùng · 0,400 m³ · 100,0 kg")).toBeVisible();
  });

  it("SE2 bị từ chối → câu tiếng Việt theo mã lỗi, không bảng xe", async () => {
    renderBox("SALES_STAFF", {
      [VEHICLES_URL]: () => {
        throw apiError(422, "QUOTE_SHIPPING_ESTIMATE_NOTHING_ESTIMABLE");
      },
    });
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Số thùng dòng 1"), "60");
    await screen.findByText("60 thùng · 1,200 m³ · 300,0 kg");
    await user.click(screen.getByRole("button", { name: "Ước lượng số xe" }));
    expect(
      await screen.findByText(
        "Không dòng nào có quy cách thùng đủ kích thước và khối lượng để ước lượng.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("gating: Sale và Quản lý kinh doanh thấy ô; vai không có mã quyền thì không thấy và không gọi API nào", async () => {
    for (const role of ["SALES_STAFF", "SALES_MANAGER"] as const) {
      mockApi(role, { post: { [TOTALS_URL]: () => totals(1) } });
      const view = renderScreen(<Harness />, role);
      expect(await screen.findByRole("heading", { name: "Ước lượng vận chuyển" })).toBeVisible();
      view.unmount();
      vi.restoreAllMocks();
    }
    for (const role of ["ORDER_COORDINATOR", "WAREHOUSE_MANAGER"] as const) {
      const api = mockApi(role);
      const view = renderScreen(<Harness />, role);
      await userEvent.type(screen.getByLabelText("Số thùng dòng 1"), "60");
      await waitFor(() =>
        expect(api.get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
      );
      // Past the debounce: a mounted box would have posted by now.
      await new Promise((resolve) => setTimeout(resolve, 600));
      expect(screen.queryByRole("heading", { name: "Ước lượng vận chuyển" })).toBeNull();
      expect(api.post).not.toHaveBeenCalled();
      view.unmount();
      vi.restoreAllMocks();
    }
  });
});

describe("Thẻ “Ước lượng vận chuyển” ở chi tiết báo giá (E-BO3)", () => {
  it("hiện lần ước lượng gần nhất và các bản chụp lúc gửi (bản sửa, giờ gửi, số liệu)", async () => {
    mockApi("SALES_STAFF", {
      get: {
        [SE3_URL]: () => ({
          latestOnDemand: VEHICLES,
          sent: [
            {
              revision: 2,
              plannedDeliveryBatches: 3,
              totals: totals(60),
              whole: VEHICLES.whole,
              perBatch: null,
              sentAt: "2026-11-30T04:00:00Z",
              sentByName: "Trần Sales",
            },
            {
              revision: 1,
              plannedDeliveryBatches: 1,
              totals: totals(40, [{ sku: OTHER_SKU, reason: "NO_CARTON" }]),
              sentAt: "2026-11-29T04:00:00Z",
              sentByName: "Trần Sales",
            },
          ],
        }),
      },
    });
    renderScreen(<QuoteShippingEstimateCard quoteId={QUOTE_ID} />, "SALES_STAFF");
    const latest = await screen.findByRole("region", { name: "Lần ước lượng gần nhất" });
    expect(within(latest).getByText("60 thùng · 1,200 m³ · 300,0 kg")).toBeVisible();
    expect(within(latest).getByRole("table", { name: "Cả đơn — ước lượng" })).toBeVisible();
    const sent = screen.getByRole("region", { name: "Bản chụp lúc gửi khách" });
    const items = within(sent).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent(/^Bản sửa 2 · gửi .* · Trần Sales · 3 đợt giao dự kiến/);
    expect(items[1]).toHaveTextContent("Bản sửa 1");
    expect(items[1]).toHaveTextContent("40 thùng");
    expect(items[1]).toHaveTextContent("chưa có quy cách thùng");
    expect(items[1]).toHaveTextContent(
      "Không có số xe (chưa ước lượng số xe cho đúng các dòng đã gửi).",
    );
  });

  it("chưa có gì → “Không có ước lượng”", async () => {
    mockApi("SALES_STAFF", { get: { [SE3_URL]: () => ({ sent: [] }) } });
    renderScreen(<QuoteShippingEstimateCard quoteId={QUOTE_ID} />, "SALES_STAFF");
    expect(await screen.findByText("Không có ước lượng")).toBeVisible();
  });

  it("vai không có sales-quote-shipping-estimates:READ: không thẻ, không gọi SE3", async () => {
    const api = mockApi("ORDER_COORDINATOR");
    renderScreen(<QuoteShippingEstimateCard quoteId={QUOTE_ID} />, "ORDER_COORDINATOR");
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText("Ước lượng vận chuyển")).toBeNull();
    expect(api.get.mock.calls.some(([url]) => url === SE3_URL)).toBe(false);
  });
});
