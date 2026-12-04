/**
 * The budget box of the quote form (VC-1 … VC-5; HOP-DONG-API shipping-fee-2026-12-01 §1.3–§1.6, §5.1): estimate →
 * suggestions prefilled → Sales edit → fee and difference; NOT_PRICED leaves manual entry; a change after the run marks
 * it stale; the estimate needs `sales-quote-shipping-estimates:CREATE`, the surcharges do not.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QUOTE_SHIPPING_BUDGET_LABELS } from "@/constants/labels-quote-shipping";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { CUSTOMER_ID, QUOTE_DRAFT_PLATE_UNPRICED, SKU } from "../__fixtures__/quote-ds02";
import {
  ADDRESS_ID,
  BUDGET_NOT_PRICED,
  BUDGET_PRICED,
  WAREHOUSE_ID,
} from "../__fixtures__/quote-freight";
import { QuoteShippingBudgetBox } from "../components/shipping-estimate/QuoteShippingBudgetBox";
import { useQuoteShippingBudget } from "../components/shipping-estimate/useQuoteShippingBudget";
import { emptyQuoteForm } from "../form-body";
import { quoteDtoSchema } from "../schemas";

import type { TestRole } from "@/test/api-screen";
import type { QuoteFormValues } from "../types";

afterEach(() => vi.restoreAllMocks());

const BUDGET_URL = "/quote-shipping-estimates/budget";
const SAVED = quoteDtoSchema.parse(QUOTE_DRAFT_PLATE_UNPRICED);

function Harness({ warehouse = WAREHOUSE_ID }: { warehouse?: string }) {
  const form = useForm<QuoteFormValues>({
    defaultValues: {
      ...emptyQuoteForm(CUSTOMER_ID),
      plannedDeliveryBatches: "2",
      deliveryAddressId: ADDRESS_ID,
      originWarehouseId: warehouse,
      lines: [
        {
          sku: SKU,
          cartons: "60",
          cartonPrice: "",
          tiers: [],
          batchCartons: [],
          shippingSurchargePerCarton: "",
        },
      ],
    },
  });
  const budget = useQuoteShippingBudget(form, SAVED);
  return (
    <form>
      <label htmlFor="cartons">Số thùng dòng 1</label>
      <input id="cartons" {...form.register("lines.0.cartons")} />
      <QuoteShippingBudgetBox form={form} budget={budget} />
    </form>
  );
}

function renderBox(
  role: TestRole = "SALES_STAFF",
  answer: () => unknown = () => BUDGET_PRICED,
  props: { warehouse?: string } = {},
) {
  const api = mockApi(role, { post: { [BUDGET_URL]: answer } });
  renderScreen(<Harness {...props} />, role);
  return api;
}
const surcharge = () => screen.getByLabelText("Cước xe / thùng dòng 1");
const RUN = "Ước tính ngân sách";

describe("Ước tính ngân sách và phụ phí theo gợi ý (VC-3, VC-4)", () => {
  it("gửi /budget với quoteId, khách, kho, địa chỉ, số đợt và số thùng từng đợt; gợi ý điền vào phụ phí trống", async () => {
    const api = renderBox();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: RUN }));
    await waitFor(() => expect(surcharge()).toHaveValue("8.000"));
    expect(api.post).toHaveBeenCalledWith(BUDGET_URL, {
      quoteId: SAVED.id,
      customerId: CUSTOMER_ID,
      originWarehouseId: WAREHOUSE_ID,
      deliveryAddressId: ADDRESS_ID,
      plannedDeliveryBatches: 2,
      lines: [{ sku: SKU, cartons: 60, batchCartons: [30, 30] }],
    });
    const batches = screen.getByRole("table", { name: "Xe và giá từng đợt" });
    const first = within(batches).getByRole("row", { name: /Đợt 1/ });
    expect(first).toHaveTextContent("1 × Xe tải 1 tấn");
    expect(first).toHaveTextContent("Bảng giá thuê xe");
    expect(first).toHaveTextContent("200.000");
    // BE #569: no carrier price — no carrier test-environment badge, every batch from the rental catalogue
    expect(within(batches).queryByText(/Giá thử nghiệm|Ahamove/)).not.toBeInTheDocument();
    expect(within(batches).getByRole("row", { name: /Đợt 2/ })).toHaveTextContent(
      "Bảng giá thuê xe",
    );
    expect(screen.getByText("Ngân sách vận chuyển").nextSibling).toHaveTextContent("440.000");
    expect(screen.getByText("Chưa xác định tuyến")).toBeVisible();
    // Flow audit round 2 B3: the suggestion is the fee by distance (480 000 / 60 = 8 000), not the vehicle 7 334.
    // F = 8 000 × 60 = 480 000; against the vehicle budget (internal) D = +40 000 (9,09%).
    expect(
      screen.getByText("Phí vận chuyển = Σ cước xe / thùng × số thùng").nextSibling,
    ).toHaveTextContent("480.000");
    expect(screen.getByText("Phí theo khoảng cách").nextSibling).toHaveTextContent("480.000");
    expect(screen.getByText("Chênh lệch so với ngân sách xe").nextSibling).toHaveTextContent(
      "40.000 ₫ (9,09%)",
    );
  });

  it("Sale hạ phụ phí → phí tính lại, chênh lệch âm, không chặn", async () => {
    renderBox();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: RUN }));
    await waitFor(() => expect(surcharge()).toHaveValue("8.000"));
    await user.clear(surcharge());
    await user.type(surcharge(), "7000");
    expect(
      screen.getByText("Phí vận chuyển = Σ cước xe / thùng × số thùng").nextSibling,
    ).toHaveTextContent("420.000");
    expect(screen.getByText("Chênh lệch so với ngân sách xe").nextSibling).toHaveTextContent(
      "-20.000 ₫ (-4,55%)",
    );
    // "Dùng gợi ý" puts the suggestion back.
    await user.click(screen.getByRole("button", { name: "Dùng gợi ý" }));
    expect(surcharge()).toHaveValue("8.000");
  });

  it("đổi số thùng sau khi ước tính → báo ước tính đã cũ, không còn gợi ý / chênh lệch", async () => {
    renderBox();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: RUN }));
    await waitFor(() => expect(surcharge()).toHaveValue("8.000"));
    await user.clear(screen.getByLabelText("Số thùng dòng 1"));
    await user.type(screen.getByLabelText("Số thùng dòng 1"), "80");
    expect(await screen.findByText("Dữ liệu đã đổi — ước tính lại")).toBeVisible();
    expect(screen.queryByText("Chênh lệch so với ngân sách xe")).toBeNull();
  });

  it("NOT_PRICED → nói lý do, Sale nhập phụ phí tay; phí vẫn tính", async () => {
    renderBox("SALES_STAFF", () => BUDGET_NOT_PRICED);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: RUN }));
    expect(
      await screen.findByText(/hết thời gian xếp xe cho mọi loại xe\. Nhập phụ phí từng dòng/),
    ).toBeVisible();
    expect(surcharge()).toHaveValue("");
    await user.type(surcharge(), "5000");
    expect(
      screen.getByText("Phí vận chuyển = Σ cước xe / thùng × số thùng").nextSibling,
    ).toHaveTextContent("300.000");
    expect(
      screen.getByText("Ngân sách xe (nội bộ, chỉ tính lãi / lỗ)").nextSibling,
    ).toHaveTextContent("chưa có ngân sách");
  });

  it("review fix 2026-12-01: tuyến UNKNOWN và đợt TOO_MANY_COMPOSITIONS có câu riêng", async () => {
    renderBox("SALES_STAFF", () => ({
      ...BUDGET_NOT_PRICED,
      routeKind: "UNKNOWN",
      notPricedReason: "TOO_MANY_COMPOSITIONS",
      batches: BUDGET_NOT_PRICED.batches.map((batch) => ({
        ...batch,
        notPricedReason: "TOO_MANY_COMPOSITIONS",
      })),
    }));
    await userEvent.click(await screen.findByRole("button", { name: RUN }));
    expect(
      await screen.findByText(
        /quá nhiều kiểu đợt khác nhau — gộp bớt hoặc nhập phụ phí tay\. Nhập phụ phí/,
      ),
    ).toBeVisible();
    expect(screen.getAllByText(/Chưa có giá: quá nhiều kiểu đợt khác nhau — gộp bớt/)).toHaveLength(
      2,
    );
  });

  it("chưa chọn kho → nút khoá và nói vì sao", async () => {
    renderBox("SALES_STAFF", () => BUDGET_PRICED, { warehouse: "" });
    expect(await screen.findByRole("button", { name: RUN })).toBeDisabled();
    expect(screen.getByText("Chọn kho dự kiến xuất để ước tính.")).toBeVisible();
  });

  it("BE từ chối (địa chỉ thiếu người nhận) → câu tiếng Việt, không phải câu của BE", async () => {
    renderBox("SALES_STAFF", () => {
      throw apiError(422, "QUOTE_DELIVERY_ADDRESS_INCOMPLETE");
    });
    await userEvent.click(await screen.findByRole("button", { name: RUN }));
    expect(
      await screen.findByText("Địa chỉ giao cần có người nhận, số điện thoại và phường / xã."),
    ).toBeVisible();
  });
});

describe("Gating ước tính (sales-quote-shipping-estimates:CREATE) — phụ phí vẫn nhập được", () => {
  it("vai không có mã CREATE: nút ước tính khoá kèm lý do (vòng kiểm 3, S2), không gọi /budget; ô phụ phí vẫn có", async () => {
    const api = mockApi("ORDER_COORDINATOR");
    renderScreen(<Harness />, "ORDER_COORDINATOR");
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
    );
    expect(surcharge()).toBeVisible();
    expect(await screen.findByText(QUOTE_SHIPPING_BUDGET_LABELS.noPermission)).toBeVisible();
    expect(screen.getByRole("button", { name: RUN })).toBeDisabled();
    expect(api.post).not.toHaveBeenCalled();
  });
});
