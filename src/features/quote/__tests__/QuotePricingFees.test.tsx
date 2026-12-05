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
    expect(screen.getByText(/Gợi ý .* · VAT 8%/)).toBeVisible();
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
    expect(screen.getByText("Không bắt buộc")).toBeVisible();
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
    const table = screen.getByRole("table", { name: "Phí theo sản phẩm" });
    const perCarton = within(table).getByLabelText("Phụ phí / thùng dòng 1");
    await user.type(perCarton, "1500");
    expect(within(table).getByRole("row", { name: /^Phụ phí đơn ít thùng/ })).toHaveTextContent(
      /20 thùng.*30\.000/,
    );
    expect(await screen.findByText("Ghi lý do phụ phí")).toBeVisible();
    await user.type(within(table).getByLabelText("Lý do phụ phí dòng 1"), "Đơn ít thùng");
    await waitFor(() => expect(screen.queryByText("Ghi lý do phụ phí")).toBeNull());
  });
});

describe("S8: câu phí khuôn nói khi nào và vì sao", () => {
  it("form mới chưa có dòng phí khuôn → không thêm câu nhắc nào", () => {
    mockApi("SALES_STAFF");
    renderScreen(<Harness plates={false} />, "SALES_STAFF");
    expect(screen.queryByText("Sau khi lưu nháp")).toBeNull();
    expect(screen.queryByText("Không có phí khuôn")).toBeNull();
  });
  it("báo giá đã lưu không có phí khuôn → nói các SKU đã từng sản xuất", () => {
    mockApi("SALES_STAFF");
    renderScreen(
      <Harness plates={false} quote={quoteDtoSchema.parse(QUOTE_ACCEPTED)} />,
      "SALES_STAFF",
    );
    expect(screen.getByText("Không có phí khuôn")).toBeInTheDocument();
  });
});

describe("Bảng phí nhóm theo SKU (chủ dự án 06/12/2026)", () => {
  it("đầu nhóm là dòng + SKU; phí khuôn và phụ phí là hai hàng của nhóm; phí vận chuyển là ô tổng tự tính", () => {
    mockApi("SALES_STAFF");
    renderScreen(<Harness />, "SALES_STAFF");
    const table = screen.getByRole("table", { name: "Phí theo sản phẩm" });
    const groups = within(table).getAllByRole("rowgroup").slice(1);
    expect(groups).toHaveLength(1);
    const [group] = groups;
    if (!group) throw new Error("no fee group");
    expect(within(group).getByRole("columnheader", { name: `Dòng 1 · ${SKU}` })).toBeVisible();
    expect(within(group).getByRole("rowheader", { name: "Phí khuôn / bản in" })).toBeVisible();
    expect(within(group).getByRole("rowheader", { name: "Phụ phí đơn ít thùng" })).toBeVisible();
    expect(screen.getByText("Tự tính")).toBeVisible();
  });
});
