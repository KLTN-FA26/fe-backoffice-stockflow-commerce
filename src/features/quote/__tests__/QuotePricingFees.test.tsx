/**
 * The fees of the quote form, in the table of the goods (pricing plan 2026-12-03 §3, §4; flow audit round 2 B4, B5; one
 * table since owner 30/12/2026): a plate fee and its VAT Sales type (the default plate-fee table and its lookup went with
 * BE PR #680, V20270420002110); per line a surcharge per carton with the reason the customer reads, its amount shown, a
 * missing reason refused.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { SKU } from "../__fixtures__/quote-ds02";
import { DEAL_DRAFT } from "../__fixtures__/quote-deal";
import { QuoteLinesEditor } from "../components/form/QuoteLinesEditor";
import { QuoteTotalsPreview } from "../components/form/QuoteTotalsPreview";
import { quoteFormSchema } from "../form-schemas";
import { quoteDtoSchema } from "../schemas";

import type { DraftPriceCheck } from "../components/form/useLinePriceCheck";
import type { QuoteFormValues } from "../types";

afterEach(() => vi.restoreAllMocks());

const DRAFT = quoteDtoSchema.parse(DEAL_DRAFT);
const NOT_CHECKED: DraftPriceCheck = {
  status: "idle",
  needsApproval: false,
  lineAt: () => ({
    status: "idle",
    tiers: null,
    suggested: null,
    verdict: "unknown",
    error: null,
    retry: () => {},
  }),
};

function Harness({
  plates = [SKU],
  surcharge = { perCarton: "", reason: "" },
}: {
  /** SKUs of the plate fees on the form. */
  plates?: string[];
  surcharge?: { perCarton: string; reason: string };
}) {
  const form = useForm<QuoteFormValues>({
    resolver: zodResolver(quoteFormSchema),
    mode: "onChange",
    defaultValues: {
      validUntil: "2099-12-31",
      terms: "",
      plateFees: plates.map((sku) => ({ sku, amount: "", taxRate: "" })),
      lines: [
        {
          lineId: DRAFT.lines[0]?.id ?? "",
          sku: SKU,
          cartons: "20",
          cartonPrice: "1150000",
          cartonSurchargePerCarton: surcharge.perCarton,
          cartonSurchargeReason: surcharge.reason,
        },
      ],
    },
  });
  const lines = useFieldArray({ control: form.control, name: "lines" });
  return (
    <form>
      <QuoteLinesEditor form={form} lines={lines} quote={DRAFT} priceCheck={NOT_CHECKED} />
      <QuoteTotalsPreview form={form} quote={DRAFT} />
    </form>
  );
}

function renderLines(props: Parameters<typeof Harness>[0] = {}) {
  mockApi("SALES_STAFF");
  renderScreen(<Harness {...props} />, "SALES_STAFF");
  return screen.getByRole("table", { name: "Các dòng báo giá" });
}

describe("Phí khuôn: VAT riêng, Sale tự nhập (B5)", () => {
  it("ô tiền và VAT để trống; Sale nhập được, thành tiền theo số vừa nhập", async () => {
    const table = renderLines();
    const amount = screen.getByLabelText(`Phí khuôn / bản in — ${SKU}`);
    const rate = screen.getByLabelText(`VAT phí khuôn ${SKU} (%)`);
    expect(amount).toHaveValue("");
    expect(rate).toHaveValue("");
    expect(rate).toHaveAccessibleDescription("Không bắt buộc");
    await userEvent.type(rate, "10");
    expect(rate).toHaveValue("10");
    await userEvent.type(amount, "1500000");
    const row = within(table).getByRole("row", { name: /^Phí khuôn/ });
    expect(within(row).getAllByRole("cell").at(-1)).toHaveTextContent("1.500.000");
  });

  it("VAT ngoài 0..<100 bị chặn", async () => {
    renderLines();
    const rate = screen.getByLabelText(`VAT phí khuôn ${SKU} (%)`);
    await userEvent.type(rate, "100");
    expect(
      await screen.findByText("VAT từ 0 đến dưới 100, tối đa hai chữ số thập phân."),
    ).toBeVisible();
  });
});

describe('Phụ phí khách thấy (B4; nhãn "Phụ phí" từ 18/12/2026)', () => {
  it("dòng chưa có phụ phí: không có hàng trống, chỉ nút thêm; bấm thì con trỏ vào ô tiền", async () => {
    renderLines();
    expect(screen.queryByLabelText("Phụ phí / thùng dòng 1")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Thêm phụ phí dòng 1" }));
    expect(screen.getByLabelText("Phụ phí / thùng dòng 1")).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Thêm phụ phí dòng 1" })).toBeNull();
  });

  it("nhập phụ phí / thùng → thành tiền = phụ phí × thùng; thiếu lý do thì báo, có lý do thì hết", async () => {
    const table = renderLines();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Thêm phụ phí dòng 1" }));
    await user.type(within(table).getByLabelText("Phụ phí / thùng dòng 1"), "1500");
    expect(within(table).getByRole("row", { name: /^Phụ phí/ })).toHaveTextContent(
      /20 thùng.*30\.000/,
    );
    expect(await screen.findByText("Ghi lý do phụ phí")).toBeVisible();
    await user.type(within(table).getByLabelText("Lý do phụ phí dòng 1"), "Đơn ít thùng");
    await waitFor(() => expect(screen.queryByText("Ghi lý do phụ phí")).toBeNull());
  });

  it("phụ phí đã lưu mở sẵn; bỏ thì hàng mất và tổng phí về 0", async () => {
    renderLines({ plates: [], surcharge: { perCarton: "1500", reason: "Đơn ít thùng" } });
    expect(screen.getByLabelText("Lý do phụ phí dòng 1")).toHaveValue("Đơn ít thùng");
    const totals = screen.getByLabelText("Tạm tính");
    expect(totals).toHaveTextContent(/Phí30\.000/);
    await userEvent.click(screen.getByRole("button", { name: "Bỏ phụ phí dòng 1" }));
    await waitFor(() => expect(screen.queryByLabelText("Lý do phụ phí dòng 1")).toBeNull());
    expect(totals).toHaveTextContent(/Phí0/);
  });
});

describe("Phí nằm dưới sản phẩm của nó, trong cùng một bảng (chủ dự án 30/12/2026)", () => {
  it("phí khuôn đứng chung nhóm với dòng hàng cùng SKU; không còn phí vận chuyển", () => {
    const table = renderLines();
    const groups = within(table).getAllByRole("rowgroup").slice(1);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toHaveTextContent(SKU);
    expect(
      within(groups[0]!).getByRole("rowheader", { name: /^Phí khuôn \/ bản in/ }),
    ).toBeVisible();
    expect(screen.queryByText(/Phí vận chuyển/)).toBeNull();
  });

  it("phí của mã không còn trên báo giá: vẫn thấy, ở cuối bảng, có ghi mã", () => {
    const table = renderLines({ plates: ["MA-CU"] });
    const groups = within(table).getAllByRole("rowgroup").slice(1);
    expect(groups).toHaveLength(2);
    expect(groups[1]).toHaveTextContent("MA-CU");
  });
});
