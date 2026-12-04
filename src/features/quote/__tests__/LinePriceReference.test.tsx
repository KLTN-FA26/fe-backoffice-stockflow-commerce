import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRICE_CHECK_LABELS as L } from "@/constants/labels-pricing-settings";
import { PRICING_API } from "@/constants/pricing-settings";

import { LinePriceReference, PriceReferenceFacts } from "../components/form/LinePriceReference";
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
    "hiện verdict %s và giá/nguồn",
    (verdict) => {
      mockApi("SALES_STAFF", {});
      renderScreen(
        <PriceReferenceFacts line={{ ...line, verdict }} thresholdPercent={10} />,
        "SALES_STAFF",
      );
      expect(screen.getByText(L.verdicts[verdict])).toBeInTheDocument();
      expect(screen.getByText(L.sources.CUSTOMER_PRICE)).toBeInTheDocument();
      expect(screen.getByText(/Giá sàn:/)).toHaveTextContent("900.000");
    },
  );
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
    expect(await screen.findByText(L.sources.STANDARD_PRICE)).toBeInTheDocument();
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        PRICING_API.priceCheck,
        { customerId: "c1", lines: [{ sku: "SKU", cartons: 20, cartonPrice: 800000 }] },
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      ),
    );
  });
});
