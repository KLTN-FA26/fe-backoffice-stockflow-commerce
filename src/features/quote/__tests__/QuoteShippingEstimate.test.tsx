/**
 * Sales shipping estimate (HOP-DONG-API-2 §C5, E-BO2 / E-BO3; QUYET-DINH C4): the box beside the quote's fees and the
 * card on the quote detail. Internal only; gated by `sales-quote-shipping-estimates:CREATE` / `:READ`.
 */
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import {
  CUSTOMER_ID,
  QUOTE_ACCEPTED,
  QUOTE_DRAFT_PLATE_UNPRICED,
  QUOTE_ID,
  SKU,
} from "../__fixtures__/quote-ds02";
import { emptyQuoteForm } from "../form-body";
import { quoteDtoSchema } from "../schemas";
import { shippingEstimateErrorMessage } from "../shipping-estimate-rules";
import { quoteShippingVehiclesSchema } from "../shipping-estimate-schemas";
import { QuoteShippingEstimateBox } from "../components/shipping-estimate/QuoteShippingEstimateBox";
import { QuoteShippingEstimateCard } from "../components/shipping-estimate/QuoteShippingEstimateCard";
import { ShippingVehiclesResult } from "../components/shipping-estimate/ShippingVehiclesResult";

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
  timedOut: false,
});
/** A type the BE did not plan in time: nothing placed, every carton unplaced, cut off (BE `option(type, null, …)`). */
const timedOut = (name: string, cartons: number, price: number | null) => ({
  ...option(name, 0, 0, price),
  unplacedCartons: cartons,
  budgetExhausted: true,
  timedOut: true,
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
  cutOff: false,
};

/** A quote already sent (no run button), and a draft saved from the create form with 3 planned batches. */
const SENT_QUOTE = quoteDtoSchema.parse(QUOTE_ACCEPTED);
const SAVED_DRAFT = quoteDtoSchema.parse({
  ...QUOTE_DRAFT_PLATE_UNPRICED,
  plannedDeliveryBatches: 3,
});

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
    renderScreen(<QuoteShippingEstimateCard quote={SENT_QUOTE} />, "SALES_STAFF");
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
    renderScreen(<QuoteShippingEstimateCard quote={SENT_QUOTE} />, "SALES_STAFF");
    expect(await screen.findByText("Không có ước lượng")).toBeVisible();
  });

  it("vai không có sales-quote-shipping-estimates:READ: không thẻ, không gọi SE3", async () => {
    const api = mockApi("ORDER_COORDINATOR");
    renderScreen(<QuoteShippingEstimateCard quote={SENT_QUOTE} />, "ORDER_COORDINATOR");
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText("Ước lượng vận chuyển")).toBeNull();
    expect(api.get.mock.calls.some(([url]) => url === SE3_URL)).toBe(false);
  });
});

describe("“Ước lượng số xe” trên thẻ của nháp đã lưu (câu hỏi 1 của review): bản chụp lúc gửi giữ số xe", () => {
  it("nháp + có mã CREATE → nút chạy SE2 với quoteId, số đợt và đúng các dòng của nháp; thẻ tải lại và hiện lần vừa tính", async () => {
    let latest: unknown = undefined;
    const api = mockApi("SALES_STAFF", {
      get: { [SE3_URL]: () => ({ latestOnDemand: latest, sent: [] }) },
      post: {
        [VEHICLES_URL]: () => {
          latest = VEHICLES;
          return VEHICLES;
        },
      },
    });
    renderScreen(<QuoteShippingEstimateCard quote={SAVED_DRAFT} />, "SALES_STAFF");
    expect(await screen.findByText("Không có ước lượng")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Ước lượng số xe" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(VEHICLES_URL, {
        quoteId: QUOTE_ID,
        plannedDeliveryBatches: 3,
        lines: [{ sku: SKU, cartons: 60 }],
      }),
    );
    const region = await screen.findByRole("region", { name: "Lần ước lượng gần nhất" });
    expect(within(region).getByRole("table", { name: "Cả đơn — ước lượng" })).toBeVisible();
  });

  it("SE2 từ chối → câu tiếng Việt ngay trên thẻ", async () => {
    mockApi("SALES_STAFF", {
      get: { [SE3_URL]: () => ({ sent: [] }) },
      post: {
        [VEHICLES_URL]: () => {
          throw apiError(422, "QUOTE_SHIPPING_ESTIMATE_NOTHING_ESTIMABLE");
        },
      },
    });
    renderScreen(<QuoteShippingEstimateCard quote={SAVED_DRAFT} />, "SALES_STAFF");
    await userEvent.click(await screen.findByRole("button", { name: "Ước lượng số xe" }));
    expect(
      await screen.findByText(
        "Không dòng nào có quy cách thùng đủ kích thước và khối lượng để ước lượng.",
      ),
    ).toBeVisible();
  });

  it("báo giá đã gửi → không có nút (không gửi lại các dòng này)", async () => {
    mockApi("SALES_STAFF", { get: { [SE3_URL]: () => ({ sent: [] }) } });
    renderScreen(<QuoteShippingEstimateCard quote={SENT_QUOTE} />, "SALES_STAFF");
    expect(await screen.findByText("Không có ước lượng")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Ước lượng số xe" })).toBeNull();
  });

  it("chỉ có mã READ → thấy thẻ, không có nút", async () => {
    mockApi(
      "ORDER_COORDINATOR",
      { get: { [SE3_URL]: () => ({ sent: [] }) } },
      { extra: ["sales-quote-shipping-estimates:READ"] },
    );
    renderScreen(<QuoteShippingEstimateCard quote={SAVED_DRAFT} />, "ORDER_COORDINATOR");
    expect(await screen.findByText("Không có ước lượng")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Ước lượng số xe" })).toBeNull();
  });
});

describe("Phương án xe rẻ nhất (QUYET-DINH B9): doanh nghiệp tự chọn xe nên thấy chi phí thấp nhất", () => {
  const SUGGESTED = "Đề xuất - chi phí thấp nhất";
  const incomplete = (
    name: string,
    price: number,
    change: { unplacedCartons?: number; budgetExhausted?: boolean },
  ) => ({ ...option(name, 1, 100, price), ...change });

  it("mỗi phương án có tổng chi phí = số xe × giá thuê; phương án hoàn chỉnh có giá rẻ nhất được đánh dấu đề xuất, kể cả khi không đứng đầu", () => {
    render(
      <ShippingVehiclesResult
        plannedDeliveryBatches={1}
        perBatch={null}
        whole={[
          // An estimate stored before the cheapest-first rule keeps its old order: the cheapest is not first.
          option("Xe tải 1,25 tấn", 3, 60, 1_000_000),
          option("Xe tải 8 tấn", 1, 80, 2_500_000),
          option("Container 40HC", 1, 30, null),
          incomplete("Xe bán tải", 100_000, { unplacedCartons: 2 }),
          incomplete("Xe tải 2,5 tấn", 200_000, { budgetExhausted: true, unplacedCartons: 1 }),
        ]}
      />,
    );
    const table = screen.getByRole("table", { name: "Cả đơn — ước lượng" });
    expect(
      within(table).getByRole("columnheader", { name: "Tổng chi phí tham khảo" }),
    ).toBeInTheDocument();
    const cheapest = within(table).getByRole("row", { name: /Xe tải 8 tấn/ });
    expect(cheapest).toHaveTextContent(SUGGESTED);
    expect(cheapest).toHaveTextContent("2.500.000");
    const three = within(table).getByRole("row", { name: /Xe tải 1,25 tấn/ });
    expect(three).toHaveTextContent("3.000.000");
    expect(three).not.toHaveTextContent(SUGGESTED);
    expect(within(table).getAllByText(SUGGESTED)).toHaveLength(1);
    const noPrice = within(table).getByRole("row", { name: /Container 40HC/ });
    expect(within(noPrice).getAllByRole("cell").at(-1)).toHaveTextContent("—");
    expect(within(table).getByRole("row", { name: /Xe bán tải/ })).not.toHaveTextContent(SUGGESTED);
    expect(within(table).getByRole("row", { name: /Xe tải 2,5 tấn/ })).not.toHaveTextContent(
      SUGGESTED,
    );
  });

  it("phương án thiếu thùng, loại xe không tính kịp hoặc không có giá không bao giờ là đề xuất — không phương án nào đủ điều kiện thì không đánh dấu", () => {
    render(
      <ShippingVehiclesResult
        plannedDeliveryBatches={1}
        perBatch={null}
        whole={[
          incomplete("Xe bán tải", 100_000, { unplacedCartons: 1 }),
          timedOut("Xe tải 2,5 tấn", 60, 200_000),
          option("Container 40HC", 1, 30, null),
        ]}
      />,
    );
    expect(screen.getByRole("table", { name: "Cả đơn — ước lượng" })).toBeVisible();
    expect(screen.queryByText(SUGGESTED)).toBeNull();
  });

  it("khối mỗi đợt có đề xuất riêng, tính từ các phương án của chính đợt đó", () => {
    render(
      <ShippingVehiclesResult
        plannedDeliveryBatches={3}
        whole={[
          option("Xe tải 8 tấn", 2, 80, 2_500_000),
          option("Xe tải 2,5 tấn", 5, 90, 1_200_000),
        ]}
        perBatch={[
          option("Xe tải 8 tấn", 1, 30, 2_500_000),
          option("Xe tải 2,5 tấn", 2, 60, 1_200_000),
        ]}
      />,
    );
    const whole = screen.getByRole("table", { name: "Cả đơn — ước lượng" });
    expect(within(whole).getByRole("row", { name: /Xe tải 8 tấn/ })).toHaveTextContent(SUGGESTED);
    const perBatch = within(
      screen.getByRole("region", { name: "Mỗi đợt (chia đều) — ước lượng" }),
    ).getByRole("table");
    const batchRow = within(perBatch).getByRole("row", { name: /Xe tải 2,5 tấn/ });
    expect(batchRow).toHaveTextContent(SUGGESTED);
    expect(batchRow).toHaveTextContent("2.400.000");
    expect(within(perBatch).getByRole("row", { name: /Xe tải 8 tấn/ })).not.toHaveTextContent(
      SUGGESTED,
    );
  });
});

describe("SE2 sau vòng sửa 1 của BE (BE-2 review): loại xe không tính kịp, kết quả bị cắt", () => {
  const SUGGESTED = "Đề xuất - chi phí thấp nhất";
  const TIMED_OUT = "Hết thời gian tính, thử lại";
  const CUT_OFF =
    "Hết thời gian tính cho mọi loại xe — kết quả này không được lưu. Bấm lại để tính.";

  it("loại xe không tính kịp (timedOut) → 'Hết thời gian tính, thử lại' thay cho số; hết ngân sách mà xếp đủ thùng vẫn là phương án hoàn chỉnh, được đề xuất", () => {
    // Parsed as the screen parses SE2: the schema must keep `timedOut`.
    const { whole } = quoteShippingVehiclesSchema.parse({
      ...VEHICLES,
      plannedDeliveryBatches: 1,
      perBatch: null,
      whole: [
        // BE order: cheapest complete first (a complete option may have run out of its search budget).
        { ...option("Xe tải 2,5 tấn", 2, 90, 900_000), budgetExhausted: true },
        option("Xe tải 8 tấn", 1, 40, 2_500_000),
        timedOut("Xe bán tải", 60, 100_000),
      ],
    });
    render(<ShippingVehiclesResult plannedDeliveryBatches={1} perBatch={null} whole={whole} />);
    const table = screen.getByRole("table", { name: "Cả đơn — ước lượng" });
    const complete = within(table).getByRole("row", { name: /Xe tải 2,5 tấn/ });
    expect(complete).toHaveTextContent(SUGGESTED);
    expect(complete).toHaveTextContent("hết thời gian tính, có thể dư xe");
    expect(within(table).getAllByText(SUGGESTED)).toHaveLength(1);
    const late = within(table).getByRole("row", { name: /Xe bán tải/ });
    expect(late).toHaveTextContent(TIMED_OUT);
    expect(late).not.toHaveTextContent("%");
    expect(late).not.toHaveTextContent("100.000");
    expect(late).not.toHaveTextContent("chưa xếp được");
  });

  it("cutOff → báo kết quả không được lưu, bảo bấm lại; vẫn hiện bảng", async () => {
    renderBox(
      "SALES_STAFF",
      {
        [VEHICLES_URL]: () => ({
          ...VEHICLES,
          estimateId: null,
          plannedDeliveryBatches: 1,
          perBatch: null,
          perBatchTotals: null,
          whole: [timedOut("Xe tải 1,5 tấn", 60, 1_800_000)],
          cutOff: true,
        }),
      },
      { quoteId: QUOTE_ID },
    );
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Số thùng dòng 1"), "60");
    await screen.findByText("60 thùng · 1,200 m³ · 300,0 kg");
    await user.click(screen.getByRole("button", { name: "Ước lượng số xe" }));
    expect(await screen.findByText(CUT_OFF)).toBeVisible();
    const row = within(screen.getByRole("table", { name: "Cả đơn — ước lượng" })).getByRole("row", {
      name: /Xe tải 1,5 tấn/,
    });
    expect(row).toHaveTextContent(TIMED_OUT);
  });

  it("thẻ của nháp đã lưu: SE2 trả cutOff → báo không lưu ngay trên thẻ (lần gần nhất của thẻ không đổi)", async () => {
    mockApi("SALES_STAFF", {
      get: { [SE3_URL]: () => ({ sent: [] }) },
      post: {
        [VEHICLES_URL]: () => ({
          ...VEHICLES,
          estimateId: null,
          whole: [timedOut("Xe tải 1,5 tấn", 60, 1_800_000)],
          cutOff: true,
        }),
      },
    });
    renderScreen(<QuoteShippingEstimateCard quote={SAVED_DRAFT} />, "SALES_STAFF");
    await userEvent.click(await screen.findByRole("button", { name: "Ước lượng số xe" }));
    expect(await screen.findByText(CUT_OFF)).toBeVisible();
    expect(screen.getByText("Không có ước lượng")).toBeVisible();
  });
});

describe("Tối đa 3000 thùng một dòng (BE `@Max(3000)` của SE1 / SE2)", () => {
  const OVER_CAP = "Dòng 1: quá 3.000 thùng — ước lượng tối đa 3.000 thùng một dòng.";

  it("dòng quá 3000 thùng → nêu dòng, không gọi SE1 / SE2, nút ước lượng số xe khoá", async () => {
    const api = renderBox();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Số thùng dòng 1"), "3001");
    expect(await screen.findByText(OVER_CAP)).toBeVisible();
    // Past the debounce: an estimating box would have posted by now.
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(totalsCalls(api)).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Ước lượng số xe" })).toBeDisabled();
    await user.clear(screen.getByLabelText("Số thùng dòng 1"));
    await user.type(screen.getByLabelText("Số thùng dòng 1"), "3000");
    expect(await screen.findByText("3.000 thùng · 1,200 m³ · 300,0 kg")).toBeVisible();
    expect(screen.queryByText(OVER_CAP)).toBeNull();
  });

  it("400 VALIDATION_FAILED trên lines[i].cartons → câu tiếng Việt nêu đúng dòng của form", async () => {
    renderBox("SALES_STAFF", {
      [VEHICLES_URL]: () => {
        throw apiError(400, "VALIDATION_FAILED", {
          "lines[0].cartons": "cartons must be at most 3000",
        });
      },
    });
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Số thùng dòng 1"), "60");
    await screen.findByText("60 thùng · 1,200 m³ · 300,0 kg");
    await user.click(screen.getByRole("button", { name: "Ước lượng số xe" }));
    expect(await screen.findByText(OVER_CAP)).toBeVisible();
    expect(screen.queryByText(/cartons must be/)).toBeNull();
  });

  it("dòng của request ≠ dòng của form (dòng trống không gửi): lines[1] là dòng thứ hai được gửi", () => {
    const error = apiError(400, "VALIDATION_FAILED", {
      "lines[1].cartons": "cartons must be at most 3000",
    });
    expect(shippingEstimateErrorMessage(error, [1, 3])).toBe(
      "Dòng 3: quá 3.000 thùng — ước lượng tối đa 3.000 thùng một dòng.",
    );
  });
});

describe("SE2 với quoteId / SE3 của báo giá khách do Sale khác phụ trách (14 BR-25, 409)", () => {
  const OWNED = "Khách này do Sale khác phụ trách";
  const refusal = () => apiError(409, "CUSTOMER_OWNED_BY_OTHER_SALES", undefined, OWNED);

  it("SE2 trên form → câu tiếng Việt của BE, không phải câu chung", async () => {
    renderBox(
      "SALES_STAFF",
      {
        [VEHICLES_URL]: () => {
          throw refusal();
        },
      },
      { quoteId: QUOTE_ID },
    );
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Số thùng dòng 1"), "60");
    await screen.findByText("60 thùng · 1,200 m³ · 300,0 kg");
    await user.click(screen.getByRole("button", { name: "Ước lượng số xe" }));
    expect(await screen.findByText(OWNED)).toBeVisible();
    expect(screen.queryByText("Không ước lượng được số xe — thử lại sau.")).toBeNull();
  });

  it("SE3 trên thẻ → câu tiếng Việt của BE, không có nút thử lại", async () => {
    mockApi("SALES_STAFF", {
      get: {
        [SE3_URL]: () => {
          throw refusal();
        },
      },
    });
    renderScreen(<QuoteShippingEstimateCard quote={SENT_QUOTE} />, "SALES_STAFF");
    expect(await screen.findByText(OWNED)).toBeVisible();
    expect(screen.queryByText("Không tải được ước lượng vận chuyển.")).toBeNull();
    expect(screen.queryByRole("button", { name: "Thử lại" })).toBeNull();
  });
});
