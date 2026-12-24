/**
 * A quote line's comparison popover (C13): the previous quote's price and the print of the SKU this one revises are two
 * captioned parts ("Giá lần trước", "So với mã cũ"), never one "bản trước" heading; the old SKU's plate set reads as
 * everywhere else (an expired set in use is "Hết hạn", warning tone).
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QUOTE_FORM_PRICING_LABELS as PL } from "@/constants/labels-quote-form-pricing";
import { mockApi, renderScreen } from "@/test/api-screen";

import { LinePrintComparison } from "../components/form/LinePrintComparison";
import { QUOTE_LINE_PRINT_COMPARISON_PATH } from "../print-comparison-api";

afterEach(() => vi.restoreAllMocks());

const C = PL.comparison;
const side = (sku: string, colourCount: number) => ({
  customerSkuId: `id-${sku}`,
  sku,
  print: { methodName: "In offset", layout: "Quanh thân", colourCount, plateCount: colourCount },
});

const COMPARISON = {
  current: side("LY-XANH-V2", 3),
  parent: side("LY-XANH", 2),
  parentPlateSets: [
    {
      id: "ps-1",
      status: "IN_USE",
      expired: true,
      plateCount: 2,
      unitsPrinted: 12000,
    },
  ],
  differences: ["COLOUR_COUNT", "PLATE_COUNT"],
};

describe("LinePrintComparison", () => {
  it("captions the print comparison apart and tones the old plate set", async () => {
    mockApi("SALES_STAFF", { get: { [QUOTE_LINE_PRINT_COMPARISON_PATH]: () => COMPARISON } });
    renderScreen(<LinePrintComparison sku="LY-XANH-V2" />, "SALES_STAFF");
    await userEvent.click(await screen.findByRole("button", { name: C.open }));
    const table = await screen.findByRole("table", { name: C.print });
    expect(within(table).getByText(`${C.previous} · LY-XANH`)).toBeInTheDocument();
    expect(within(table).getByText("Số màu")).toBeInTheDocument();
    expect(screen.queryByText(/bản trước/i)).not.toBeInTheDocument();
    expect(screen.getByText("Hết hạn").firstElementChild).toHaveClass("bg-dot-warning");
  });
});
