/**
 * Pricing plan 2026-12-03 §2 in the quote form (flow audit round 2 B2, B3; pricing round 2 items 4, 6): the fee by
 * distance band × m³ is shown per batch and the line's `suggestedSurchargePerCarton` (its share) is what "Dùng gợi ý"
 * puts in; with no road km Sales pick one of the run's own `bands` that may be chosen by hand and the run goes again with
 * `distanceBandCode` — never while a road distance exists, never the open band; a BE refusal of the band says why.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";
import { mockApi, renderScreen } from "@/test/api-screen";

import { CUSTOMER_ID, QUOTE_DRAFT_PLATE_UNPRICED, SKU } from "../__fixtures__/quote-ds02";
import { ADDRESS_ID, BUDGET_PRICED, WAREHOUSE_ID } from "../__fixtures__/quote-freight";
import { QuoteShippingBudgetBox } from "../components/shipping-estimate/QuoteShippingBudgetBox";
import { useQuoteShippingBudget } from "../components/shipping-estimate/useQuoteShippingBudget";
import { emptyQuoteForm } from "../form-body";
import { quoteDtoSchema } from "../schemas";

import type { PermissionCode } from "@/lib/auth";
import type { QuoteFormValues } from "../types";

afterEach(() => vi.restoreAllMocks());

const BUDGET_URL = "/quote-shipping-estimates/budget";
const POLICY_URL = "/freight-settings/distance-policy";
const SAVED = quoteDtoSchema.parse(QUOTE_DRAFT_PLATE_UNPRICED);
const RUN = "Ước tính ngân sách";

const NO_ROAD = {
  ...BUDGET_PRICED,
  distanceShippingFee: {
    ...BUDGET_PRICED.distanceShippingFee,
    status: "NO_DESTINATION",
    km: null,
    bandCode: null,
    batches: [],
    fee: null,
    suggestedSurchargePerCarton: {},
  },
  lines: [{ ...BUDGET_PRICED.lines[0], suggestedSurchargePerCarton: undefined }],
  suggestedFee: undefined,
  suggestedDifference: undefined,
};
const BY_HAND = {
  ...BUDGET_PRICED,
  distanceShippingFee: {
    ...BUDGET_PRICED.distanceShippingFee,
    status: "BAND_BY_HAND",
    km: null,
    bandCode: "B2",
    bandChosenByHand: true,
    suggestedSurchargePerCarton: { [SKU]: 9000 },
  },
  lines: [{ ...BUDGET_PRICED.lines[0], suggestedSurchargePerCarton: 9000 }],
};

function Harness() {
  const form = useForm<QuoteFormValues>({
    defaultValues: {
      ...emptyQuoteForm(CUSTOMER_ID),
      plannedDeliveryBatches: "2",
      deliveryAddressId: ADDRESS_ID,
      originWarehouseId: WAREHOUSE_ID,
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
  return <QuoteShippingBudgetBox form={form} budget={budget} />;
}

function renderBox(answer: (body: unknown) => unknown, extra: readonly PermissionCode[] = []) {
  const api = mockApi(
    "SALES_STAFF",
    { post: { [BUDGET_URL]: (_p, body) => answer(body) } },
    { extra },
  );
  renderScreen(<Harness />, "SALES_STAFF");
  return api;
}
const surcharge = () => screen.getByLabelText("Cước xe / thùng dòng 1");

describe("Phí vận chuyển theo khoảng cách trong form báo giá (B2, B3)", () => {
  it("có km đường bộ: hiện km, mốc, từng đợt (áp mức tối thiểu) và tổng; không có ô chọn mốc", async () => {
    renderBox(() => BUDGET_PRICED);
    await userEvent.click(await screen.findByRole("button", { name: RUN }));
    const panel = (await screen.findByRole("heading", { name: "Phí vận chuyển theo khoảng cách" }))
      .parentElement as HTMLElement;
    expect(within(panel).getByText("25,4 km")).toBeVisible();
    expect(within(panel).getByText("B2")).toBeVisible();
    const rows = within(panel).getAllByRole("row", { name: /Đợt \d/ });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("240.000");
    expect(rows[0]).toHaveTextContent("Áp mức tối thiểu");
    expect(
      within(panel).getByText("Phí vận chuyển theo khoảng cách (chưa VAT)").nextSibling,
    ).toHaveTextContent("480.000");
    expect(screen.queryByText("Chọn mốc khoảng cách")).toBeNull();
    // The vehicle budget is still there, labelled internal.
    expect(screen.getByText("Ngân sách xe (nội bộ)")).toBeVisible();
  });

  it("'Dùng gợi ý' lấy suggestedSurchargePerCarton của dòng (phí theo khoảng cách), không budgetSurchargePerCarton", async () => {
    renderBox(() => BUDGET_PRICED);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: RUN }));
    await waitFor(() => expect(surcharge()).toHaveValue("8.000"));
    await user.clear(surcharge());
    await user.type(surcharge(), "1");
    await user.click(screen.getByRole("button", { name: "Dùng gợi ý" }));
    expect(surcharge()).toHaveValue("8.000");
    expect(surcharge()).not.toHaveValue("7.334");
  });

  it("không có km đường bộ: nói vì sao, chọn mốc bằng tay → ước tính lại với distanceBandCode", async () => {
    const api = renderBox((body) =>
      (body as { distanceBandCode?: string }).distanceBandCode ? BY_HAND : NO_ROAD,
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: RUN }));
    expect(await screen.findByText("Địa chỉ chưa ghim")).toBeVisible();
    // The short tag comes with its action: back to the delivery address field.
    expect(screen.getByRole("button", { name: "Chọn lại địa chỉ" })).toBeVisible();
    expect(surcharge()).toHaveValue("");
    const picker = await screen.findByRole("combobox", { name: /^Chọn mốc khoảng cách/ });
    await waitFor(() => expect(picker).toBeEnabled());
    await user.click(picker);
    // The open band (B3, choosableByHand false) is not offered: it needs the road km.
    expect(screen.queryByRole("option", { name: /^B3/ })).toBeNull();
    await user.click(await screen.findByRole("option", { name: "B2: 10–40 km" }));
    await waitFor(() => expect(surcharge()).toHaveValue("9.000"));
    const calls = api.post.mock.calls.filter(([url]) => url === BUDGET_URL);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.[1]).toMatchObject({ distanceBandCode: "B2", quoteId: SAVED.id });
    expect(screen.getByText("(chọn bằng tay)")).toBeVisible();
  });

  it("mốc đến từ chính lần ước tính: Sale không cần mã cài đặt, không đọc bảng mốc riêng", async () => {
    const api = renderBox(() => NO_ROAD);
    await userEvent.click(await screen.findByRole("button", { name: RUN }));
    expect(await screen.findByRole("combobox", { name: /^Chọn mốc khoảng cách/ })).toBeVisible();
    expect(api.get).not.toHaveBeenCalledWith(POLICY_URL, expect.anything());
  });

  it("BE từ chối mốc chọn tay (đã có km đường bộ) → câu tiếng Việt, bỏ mốc đã chọn", async () => {
    let calls = 0;
    renderBox((body) => {
      calls += 1;
      if ((body as { distanceBandCode?: string }).distanceBandCode)
        throw new ApiError(400, "VALIDATION_FAILED", "Dữ liệu không hợp lệ", undefined, undefined, {
          distanceBandCode: "BandByHandWithRoad",
        });
      return NO_ROAD;
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: RUN }));
    const picker = await screen.findByRole("combobox", { name: /^Chọn mốc khoảng cách/ });
    await waitFor(() => expect(picker).toBeEnabled());
    await user.click(picker);
    await user.click(await screen.findByRole("option", { name: "B1: 0–10 km" }));
    expect(await screen.findByText(/đã có quãng đường thực/)).toBeVisible();
    expect(calls).toBe(2);
  });

  it("BE từ chối mốc trên trường bandCode (Unknown: mốc rời bảng giá) → câu tiếng Việt, lần chạy sau không gửi lại mốc", async () => {
    const bodies: unknown[] = [];
    renderBox((body) => {
      bodies.push(body);
      if ((body as { distanceBandCode?: string }).distanceBandCode)
        throw new ApiError(400, "VALIDATION_FAILED", "Dữ liệu không hợp lệ", undefined, undefined, {
          bandCode: "Unknown",
        });
      return NO_ROAD;
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: RUN }));
    const picker = await screen.findByRole("combobox", { name: /^Chọn mốc khoảng cách/ });
    await waitFor(() => expect(picker).toBeEnabled());
    await user.click(picker);
    await user.click(await screen.findByRole("option", { name: "B1: 0–10 km" }));
    expect(
      await screen.findByText(/Mốc khoảng cách này không còn trong bảng giá hiện hành, chọn lại/),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: RUN }));
    await waitFor(() => expect(bodies).toHaveLength(3));
    expect((bodies[2] as { distanceBandCode?: string }).distanceBandCode ?? null).toBeNull();
  });
});
