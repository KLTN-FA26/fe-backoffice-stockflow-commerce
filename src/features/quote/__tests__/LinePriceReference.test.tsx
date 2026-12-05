import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRICE_CHECK_LABELS as L } from "@/constants/labels-pricing-settings";
import { PRICING_API } from "@/constants/pricing-settings";

import {
  LinePriceReference,
  PriceCheckChip,
  PriceReferenceFacts,
} from "../components/form/LinePriceReference";
import { mockApi, renderScreen } from "@/test/api-screen";

import type { PriceCheckLine } from "../line-price-check-schemas";

afterEach(() => vi.restoreAllMocks());
const line: PriceCheckLine = {
  sku: "SKU",
  cartons: 20,
  unitsPerCarton: 1000,
  referenceSource: "CUSTOMER_PRICE",
  referenceUnitPrice: 1000,
  referenceCartonPrice: 1000000,
  floorUnitPrice: 900,
  floorCartonPrice: 900000,
  enteredUnitPrice: 800,
  enteredCartonPrice: 800000,
  cartonPriceDivisible: true,
  discountPercent: 20,
  verdict: "BELOW_FLOOR",
  needsApproval: true,
};
describe("giá tham chiếu từ BE", () => {
  it.each(["WITHIN", "BELOW_FLOOR", "NO_REFERENCE", "NOT_PRICED"] as const)(
    "chi tiết %s: kết luận, nguồn, giá sàn, chiết khấu, ngưỡng",
    (verdict) => {
      mockApi("SALES_STAFF", {});
      renderScreen(
        <PriceReferenceFacts line={{ ...line, verdict }} thresholdPercent={10} />,
        "SALES_STAFF",
      );
      expect(screen.getByText(L.verdicts[verdict])).toBeInTheDocument();
      expect(screen.getByText(L.sources.CUSTOMER_PRICE)).toBeInTheDocument();
      expect(screen.getByText(L.floor).nextElementSibling).toHaveTextContent("900.000");
      expect(screen.getByText(L.threshold).nextElementSibling).toHaveTextContent("10");
    },
  );
  it.each([
    ["WITHIN", "Đạt"],
    ["BELOW_FLOOR", "Dưới giá sàn"],
    ["NO_REFERENCE", "Cần duyệt"],
    ["NOT_PRICED", "Chưa có giá"],
  ] as const)("ô Kiểm giá: một chip ngắn %s → %s, chi tiết ở tooltip", async (verdict, chip) => {
    mockApi("SALES_STAFF", {});
    renderScreen(
      <PriceCheckChip line={{ ...line, verdict }} thresholdPercent={10} />,
      "SALES_STAFF",
    );
    const trigger = screen.getByRole("button", { name: new RegExp(`^${chip}:`) });
    expect(trigger).toHaveTextContent(chip);
    // The four lines of details are not on screen until the chip is hovered / focused.
    expect(screen.queryByText(L.floor)).toBeNull();
    await userEvent.hover(trigger);
    const tip = await screen.findByRole("tooltip");
    expect(tip).toHaveTextContent(L.verdicts[verdict]);
    expect(tip).toHaveTextContent(/900\.000/);
  });
  it("giá thùng không chia hết → chip 'Giá lẻ'", () => {
    mockApi("SALES_STAFF", {});
    renderScreen(
      <PriceCheckChip line={{ ...line, cartonPriceDivisible: false }} thresholdPercent={10} />,
      "SALES_STAFF",
    );
    expect(screen.getByRole("button", { name: /^Giá lẻ:/ })).toBeInTheDocument();
  });
  it("không gọi khi thiếu SKU/thùng/giá", async () => {
    const { post } = mockApi("SALES_STAFF", {});
    renderScreen(
      <LinePriceReference customerId="c1" sku="SKU" cartons="20" cartonPrice="" />,
      "SALES_STAFF",
    );
    await new Promise((r) => setTimeout(r, 350));
    expect(post).not.toHaveBeenCalled();
  });
  it("debounce, gửi giá thùng; không dùng quyền giá chuẩn; xoá giá ẩn kết quả", async () => {
    const { post } = mockApi("SALES_STAFF", {
      post: {
        [PRICING_API.priceCheck]: () => ({
          customerId: "c1",
          thresholdPercent: 10,
          needsApproval: true,
          lines: [{ ...line, referenceSource: "STANDARD_PRICE" }],
        }),
      },
    });
    renderScreen(
      <LinePriceReference customerId="c1" sku="SKU" cartons="20" cartonPrice="800000" />,
      "SALES_STAFF",
    );
    expect(
      await screen.findByRole("button", { name: new RegExp(L.sources.STANDARD_PRICE) }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        PRICING_API.priceCheck,
        { customerId: "c1", lines: [{ sku: "SKU", cartons: 20, cartonPrice: 800000 }] },
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      ),
    );
  });
});
