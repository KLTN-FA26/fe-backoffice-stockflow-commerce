/**
 * The shipping box of the quote form (VC-1, VC-3; HOP-DONG-API shipping-fee-2026-12-01 §1.5–§1.6, §5.1): estimate →
 * suggestions by distance prefilled → Sales edit → fee; no distance fee leaves manual entry; a change after the run marks
 * it stale; the estimate needs `sales-quote-shipping-estimates:CREATE`, the surcharges do not. No vehicle budget is shown
 * (owner decision 2026-12-05).
 */
import { screen, waitFor } from "@testing-library/react";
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
const RUN = QUOTE_SHIPPING_BUDGET_LABELS.run;

describe("Ước tính và phụ phí theo gợi ý khoảng cách (VC-3)", () => {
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
    expect(screen.getByText("Tổng phí vận chuyển").nextSibling).toHaveTextContent("480.000");
    expect(screen.getByText("Phí theo khoảng cách").nextSibling).toHaveTextContent("480.000");
    // Owner decision 2026-12-05: no vehicle budget, vehicle table or difference from it.
    for (const gone of [
      "Ngân sách xe (nội bộ)",
      "Xe và giá từng đợt",
      "Ngân sách xe",
      "Chênh lệch so với ngân sách xe",
    ])
      expect(screen.queryByText(gone)).toBeNull();
    expect(screen.queryByText(/Chưa có giá/)).toBeNull();
  });

  it("Sale hạ phụ phí → phí tính lại, không chặn", async () => {
    renderBox();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: RUN }));
    await waitFor(() => expect(surcharge()).toHaveValue("8.000"));
    await user.clear(surcharge());
    await user.type(surcharge(), "7000");
    expect(screen.getByText("Tổng phí vận chuyển").nextSibling).toHaveTextContent("420.000");
    // "Dùng gợi ý" puts the suggestion back.
    await user.click(screen.getByRole("button", { name: "Dùng gợi ý" }));
    expect(surcharge()).toHaveValue("8.000");
  });

  it("đổi số thùng sau khi ước tính → báo ước tính đã cũ, không còn phí theo khoảng cách", async () => {
    renderBox();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: RUN }));
    await waitFor(() => expect(surcharge()).toHaveValue("8.000"));
    await user.clear(screen.getByLabelText("Số thùng dòng 1"));
    await user.type(screen.getByLabelText("Số thùng dòng 1"), "80");
    expect(await screen.findByText("Dữ liệu đã đổi — ước tính lại")).toBeVisible();
    expect(screen.queryByText("Phí theo khoảng cách")).toBeNull();
  });

  it("không có phí theo khoảng cách → không gợi ý, Sale nhập phụ phí tay; phí vẫn tính", async () => {
    renderBox("SALES_STAFF", () => BUDGET_NOT_PRICED);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: RUN }));
    expect(surcharge()).toHaveValue("");
    await user.type(surcharge(), "5000");
    expect(screen.getByText("Tổng phí vận chuyển").nextSibling).toHaveTextContent("300.000");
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
