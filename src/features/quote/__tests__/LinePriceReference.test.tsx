import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRICE_CHECK_VERDICT_LABELS } from "@/constants/labels-quote-costing";
import { PRICE_CHECK_LABELS as L } from "@/constants/labels-quote-price-check";
import { QUOTE_PRICE_CHECK } from "@/constants/quote-costing";

import {
  LinePriceReference,
  PriceCheckChip,
  PriceReferenceFacts,
} from "../components/form/LinePriceReference";
import { mockApi, renderScreen } from "@/test/api-screen";

import type { PriceCheckLine } from "../line-price-check-schemas";

afterEach(() => vi.restoreAllMocks());
const line: PriceCheckLine = {
  lineNo: 1,
  sku: "SKU",
  cartons: 20,
  floorCartonPrice: 900_000,
  suggestedCartonPrice: 1_100_000,
  costValidUntil: "2026-12-31",
  verdict: "BELOW_FLOOR",
};
describe("kiểm giá theo khung giá từ BE (ADR-0021)", () => {
  it.each(["AT_OR_ABOVE_SUGGESTED", "DISCRETION", "BELOW_FLOOR", "NOT_PRICED"] as const)(
    "chi tiết %s: kết luận, giá sàn, giá đề xuất, hạn giá vốn",
    (verdict) => {
      mockApi("SALES_STAFF", {});
      renderScreen(<PriceReferenceFacts line={{ ...line, verdict }} />, "SALES_STAFF");
      expect(screen.getByText(PRICE_CHECK_VERDICT_LABELS[verdict])).toBeInTheDocument();
      expect(screen.getByText(L.floor).nextElementSibling).toHaveTextContent("900.000");
      expect(screen.getByText(L.suggested).nextElementSibling).toHaveTextContent("1.100.000");
      expect(screen.getByText(L.costValidUntil)).toBeInTheDocument();
    },
  );
  it("không có khung giá: giá sàn và giá đề xuất trống", () => {
    mockApi("SALES_STAFF", {});
    renderScreen(
      <PriceReferenceFacts
        line={{
          ...line,
          verdict: "NO_COST",
          floorCartonPrice: null,
          suggestedCartonPrice: null,
          costValidUntil: null,
        }}
      />,
      "SALES_STAFF",
    );
    expect(screen.getByText(PRICE_CHECK_VERDICT_LABELS.NO_COST)).toBeInTheDocument();
    expect(screen.getByText(L.floor).nextElementSibling).toHaveTextContent("—");
    expect(screen.queryByText(L.costValidUntil)).toBeNull();
  });
  it.each(["AT_OR_ABOVE_SUGGESTED", "BELOW_FLOOR", "COST_EXPIRED"] as const)(
    "ô Kiểm giá: một chip ngắn %s, chi tiết ở tooltip",
    async (verdict) => {
      mockApi("SALES_STAFF", {});
      renderScreen(<PriceCheckChip line={{ ...line, verdict }} />, "SALES_STAFF");
      const chip = PRICE_CHECK_VERDICT_LABELS[verdict];
      const trigger = screen.getByRole("button", { name: chip });
      expect(trigger).toHaveTextContent(chip);
      // The details are not on screen until the chip is hovered / focused.
      expect(screen.queryByText(L.floor)).toBeNull();
      await userEvent.hover(trigger);
      const tip = await screen.findByRole("tooltip");
      expect(tip).toHaveTextContent(/900\.000/);
    },
  );
  it("không gọi khi thiếu số thùng", async () => {
    const { post } = mockApi("SALES_STAFF", {});
    renderScreen(
      <LinePriceReference customerId="c1" sku="SKU" cartons="" cartonPrice="800000" />,
      "SALES_STAFF",
    );
    await new Promise((r) => setTimeout(r, 350));
    expect(post).not.toHaveBeenCalled();
  });
  it("debounce, gửi giá thùng (trống = null) và hiện kết luận của BE", async () => {
    const { post } = mockApi("SALES_STAFF", {
      post: {
        [QUOTE_PRICE_CHECK.path]: () => ({
          customerId: "c1",
          needsApproval: true,
          ready: true,
          tiers: [line],
        }),
      },
    });
    renderScreen(
      <LinePriceReference customerId="c1" sku="SKU" cartons="20" cartonPrice="800000" />,
      "SALES_STAFF",
    );
    expect(
      await screen.findByRole("button", { name: PRICE_CHECK_VERDICT_LABELS.BELOW_FLOOR }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        QUOTE_PRICE_CHECK.path,
        { customerId: "c1", lines: [{ sku: "SKU", cartons: 20, cartonPrice: 800000 }] },
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      ),
    );
  });
});
