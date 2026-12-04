/**
 * The fees card of the quote form (pricing plan 2026-12-03 §3, §4; flow audit round 2 B4, B5): a plate fee prefilled
 * from the plate-fee table's default (amount and VAT, Sales may change both) for `sales-pricing-settings:READ` only; per
 * line a surcharge per carton with the reason the customer reads, its amount shown, a missing reason refused.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { CUSTOMER_ID, QUOTE_ACCEPTED, SKU } from "../__fixtures__/quote-ds02";
import { QuoteFeesEditor } from "../components/form/QuoteFeesEditor";
import { emptyQuoteForm } from "../form-body";
import { quoteFormSchema } from "../form-schemas";
import { quoteDtoSchema } from "../schemas";

import type { PermissionCode } from "@/lib/auth";
import type { Quote, QuoteFormValues } from "../types";

afterEach(() => vi.restoreAllMocks());

const LOOKUP_URL = "/pricing-settings/plate-fees/lookup";
const READ: PermissionCode = "sales-pricing-settings:READ";
const LOOKUP = {
  sku: SKU,
  productId: null,
  colourCount: 2,
  defaultId: null,
  amount: 1_200_000,
  taxRatePercent: 8,
  taxRateFromDefault: true,
};

function Harness({ plates = true, quote }: { plates?: boolean; quote?: Quote }) {
  const form = useForm<QuoteFormValues>({
    resolver: zodResolver(quoteFormSchema),
    mode: "onChange",
    defaultValues: {
      ...emptyQuoteForm(CUSTOMER_ID),
      plateFees: plates ? [{ sku: SKU, amount: "", taxRate: "" }] : [],
      lines: [
        {
          sku: SKU,
          cartons: "20",
          cartonPrice: "",
          tiers: [],
          batchCartons: [],
          shippingSurchargePerCarton: "",
          cartonSurchargePerCarton: "",
          cartonSurchargeReason: "",
        },
      ],
    },
  });
  return (
    <form>
      <QuoteFeesEditor form={form} quote={quote} />
    </form>
  );
}

function renderFees(extra: readonly PermissionCode[] = [READ]) {
  const api = mockApi("SALES_STAFF", { get: { [LOOKUP_URL]: () => LOOKUP } }, { extra });
  renderScreen(<Harness />, "SALES_STAFF");
  return api;
}

describe("Phí khuôn: VAT riêng, gợi ý từ bảng phí khuôn mặc định (B5)", () => {
  it("có quyền đọc bảng phí: điền tiền + VAT còn trống và nói nguồn; Sale sửa được", async () => {
    const api = renderFees();
    const amount = screen.getByLabelText(`Phí khuôn / bản in — ${SKU}`);
    const rate = screen.getByLabelText(`VAT phí khuôn ${SKU} (%)`);
    await waitFor(() => expect(amount).toHaveValue("1.200.000"));
    expect(rate).toHaveValue("8");
    expect(api.get).toHaveBeenCalledWith(
      LOOKUP_URL,
      expect.objectContaining({ params: { sku: SKU } }),
    );
    expect(
      screen.getByText(/Theo bảng phí khuôn mặc định: .*VAT 8% — Sale có thể sửa\./),
    ).toBeVisible();
    await userEvent.clear(rate);
    await userEvent.type(rate, "10");
    expect(rate).toHaveValue("10");
  });

  it("không có quyền: không tra bảng phí, ô để trống với gợi ý 'theo mặc định'", async () => {
    const api = renderFees([]);
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
    );
    expect(api.get).not.toHaveBeenCalledWith(LOOKUP_URL, expect.anything());
    expect(screen.getByLabelText(`VAT phí khuôn ${SKU} (%)`)).toHaveValue("");
    expect(
      screen.getByText("Để trống: theo bảng phí khuôn mặc định, không có thì VAT chuẩn."),
    ).toBeVisible();
  });

  it("VAT ngoài 0..<100 bị chặn", async () => {
    renderFees([]);
    const rate = screen.getByLabelText(`VAT phí khuôn ${SKU} (%)`);
    await userEvent.type(rate, "100");
    expect(
      await screen.findByText("VAT từ 0 đến dưới 100, tối đa hai chữ số thập phân."),
    ).toBeVisible();
  });
});

describe("Phụ phí theo thùng khách thấy (B4)", () => {
  it("nhập phụ phí / thùng → thành tiền = phụ phí × thùng; thiếu lý do thì báo, có lý do thì hết", async () => {
    renderFees([]);
    const user = userEvent.setup();
    const table = screen.getByRole("table", { name: "Phụ phí đơn ít thùng" });
    const perCarton = within(table).getByLabelText("Phụ phí / thùng dòng 1");
    await user.type(perCarton, "1500");
    expect(within(table).getByRole("row", { name: /^1/ })).toHaveTextContent(/30\.000/);
    expect(await screen.findByText("Có phụ phí thì phải ghi lý do (khách đọc).")).toBeVisible();
    await user.type(within(table).getByLabelText("Lý do phụ phí dòng 1"), "Đơn ít thùng");
    await waitFor(() =>
      expect(screen.queryByText("Có phụ phí thì phải ghi lý do (khách đọc).")).toBeNull(),
    );
  });
});

describe("S8: câu phí khuôn nói khi nào và vì sao", () => {
  it("form mới chưa có dòng phí khuôn → nói bấm Lưu nháp thì hệ thống thêm", () => {
    mockApi("SALES_STAFF");
    renderScreen(<Harness plates={false} />, "SALES_STAFF");
    expect(screen.getByText(/bấm Lưu nháp/)).toHaveTextContent("Phí khuôn in");
  });
  it("báo giá đã lưu không có phí khuôn → nói các SKU đã từng sản xuất", () => {
    mockApi("SALES_STAFF");
    renderScreen(
      <Harness plates={false} quote={quoteDtoSchema.parse(QUOTE_ACCEPTED)} />,
      "SALES_STAFF",
    );
    expect(screen.getByText(/đã từng sản xuất/)).toBeInTheDocument();
  });
});
