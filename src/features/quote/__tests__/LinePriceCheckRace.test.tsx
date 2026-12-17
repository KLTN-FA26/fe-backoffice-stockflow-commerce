import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { PRICE_CHECK_VERDICT_LABELS as V } from "@/constants/labels-quote-costing";
import { QUOTE_PRICE_CHECK } from "@/constants/quote-costing";

import { Button } from "@/components/ui/button";

import { LinePriceReference } from "../components/form/LinePriceReference";
import { linePriceCheckInput } from "../line-price-check-schemas";
import { mockApi, renderScreen } from "@/test/api-screen";

type Verdict = "AT_OR_ABOVE_SUGGESTED" | "DISCRETION" | "NOT_PRICED";
const result = (verdict: Verdict) => ({
  customerId: "c1",
  needsApproval: false,
  ready: true,
  tiers: [
    {
      lineNo: 1,
      sku: "SKU",
      cartons: 20,
      floorCartonPrice: 550000,
      suggestedCartonPrice: 650000,
      costValidUntil: "2026-12-31",
      verdict,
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
it("debounce chỉnh dòng, huỷ request cũ và bỏ qua câu trả lời muộn; xoá giá hỏi lại với giá trống", async () => {
  const user = userEvent.setup();
  let finish: ((value: ReturnType<typeof result>) => void) | undefined;
  const { post } = mockApi("SALES_STAFF", {
    post: {
      [QUOTE_PRICE_CHECK.path]: (_params, body) => {
        const input = linePriceCheckInput.parse(body);
        if (input.lines[0]?.cartonPrice === 800000)
          return new Promise<ReturnType<typeof result>>((resolve) => {
            finish = resolve;
          });
        if (input.lines[0]?.cartonPrice === null) return result("NOT_PRICED");
        return result("DISCRETION");
      },
    },
  });
  renderScreen(<Harness />, "SALES_STAFF");
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  const firstSignal = post.mock.calls[0]?.[2]?.signal;
  await user.click(screen.getByRole("button", { name: "Giá thứ hai" }));
  await user.click(screen.getByRole("button", { name: "Giá cuối" }));
  expect(firstSignal?.aborted).toBe(true);
  // The chip's name is the BE's verdict (the details are in its tooltip).
  const chip = (verdict: Verdict) => screen.queryByRole("button", { name: V[verdict] });
  await waitFor(() => expect(chip("DISCRETION")).toBeInTheDocument());
  expect(post).toHaveBeenCalledTimes(2);
  expect(post.mock.calls[1]?.[1]).toMatchObject({ lines: [{ cartonPrice: 600000 }] });
  // The late answer of the first, aborted request never replaces the current one
  finish?.(result("AT_OR_ABOVE_SUGGESTED"));
  await waitFor(() => expect(chip("AT_OR_ABOVE_SUGGESTED")).not.toBeInTheDocument());
  await user.click(screen.getByRole("button", { name: "Xoá giá" }));
  expect(chip("DISCRETION")).not.toBeInTheDocument();
  await waitFor(() => expect(chip("NOT_PRICED")).toBeInTheDocument());
  expect(post.mock.calls.at(-1)?.[1]).toMatchObject({ lines: [{ cartonPrice: null }] });
});
