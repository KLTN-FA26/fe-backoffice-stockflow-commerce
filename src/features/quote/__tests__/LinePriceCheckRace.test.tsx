import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { PRICE_CHECK_LABELS as L } from "@/constants/labels-pricing-settings";
import { PRICING_API } from "@/constants/pricing-settings";

import { Button } from "@/components/ui/button";

import { LinePriceReference } from "../components/form/LinePriceReference";
import { linePriceCheckInput } from "../line-price-check-schemas";
import { mockApi, renderScreen } from "@/test/api-screen";

const result = (source: "CUSTOMER_PRICE" | "STANDARD_PRICE") => ({
  customerId: "c1",
  thresholdPercent: 10,
  needsApproval: false,
  lines: [
    {
      sku: "SKU",
      cartons: 20,
      unitsPerCarton: 1000,
      referenceSource: source,
      referenceUnitPrice: 1000,
      referenceCartonPrice: 1000000,
      floorUnitPrice: 900,
      floorCartonPrice: 900000,
      enteredUnitPrice: 1000,
      enteredCartonPrice: 1000000,
      cartonPriceDivisible: true,
      discountPercent: 0,
      verdict: "WITHIN",
      needsApproval: false,
    },
  ],
});
function Harness() {
  const [price, setPrice] = useState("800000");
  return (
    <>
      <Button onClick={() => setPrice("700000")}>Giá thứ hai</Button>
      <Button onClick={() => setPrice("600000")}>Giá cuối</Button>
      <Button onClick={() => setPrice("")}>Xoá giá</Button>
      <LinePriceReference customerId="c1" sku="SKU" cartons="20" cartonPrice={price} />
    </>
  );
}
afterEach(() => vi.restoreAllMocks());
it("debounce chỉnh dòng, huỷ request cũ và bỏ qua câu trả lời muộn; xoá giá ẩn dữ liệu", async () => {
  const user = userEvent.setup();
  let finish: ((value: ReturnType<typeof result>) => void) | undefined;
  const { post } = mockApi("SALES_STAFF", {
    post: {
      [PRICING_API.priceCheck]: (_params, body) => {
        const input = linePriceCheckInput.parse(body);
        if (input.lines[0]?.cartonPrice === 800000)
          return new Promise<ReturnType<typeof result>>((resolve) => {
            finish = resolve;
          });
        return result("STANDARD_PRICE");
      },
    },
  });
  renderScreen(<Harness />, "SALES_STAFF");
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  const firstSignal = post.mock.calls[0]?.[2]?.signal;
  await user.click(screen.getByRole("button", { name: "Giá thứ hai" }));
  await user.click(screen.getByRole("button", { name: "Giá cuối" }));
  expect(firstSignal?.aborted).toBe(true);
  // The chip's name carries the reference's source (the details are in its tooltip).
  const chip = (source: string) => screen.queryByRole("button", { name: new RegExp(source) });
  await waitFor(() => expect(chip(L.sources.STANDARD_PRICE)).toBeInTheDocument());
  expect(post).toHaveBeenCalledTimes(2);
  expect(post.mock.calls[1]?.[1]).toMatchObject({ lines: [{ cartonPrice: 600000 }] });
  finish?.(result("CUSTOMER_PRICE"));
  await waitFor(() => expect(chip(L.sources.CUSTOMER_PRICE)).not.toBeInTheDocument());
  await user.click(screen.getByRole("button", { name: "Xoá giá" }));
  expect(chip(L.sources.STANDARD_PRICE)).not.toBeInTheDocument();
});
