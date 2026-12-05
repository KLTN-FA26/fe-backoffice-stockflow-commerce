import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { UI_LABELS } from "@/constants";

import { ColorLegend } from "./ColorLegend";

import type { LegendRow } from "../../lib/box-colors";

const L = UI_LABELS.loadPlan.boxLegend;

const row = (over: Partial<LegendRow>): LegendRow => ({
  key: "k",
  color: "#60a5fa",
  order: "SO-1",
  cartonCm: "80 × 60 × 60",
  packages: 5,
  partName: "SKU-A",
  codes: ["LPN-1", "LPN-2"],
  ...over,
});

afterEach(cleanup);

describe("ColorLegend", () => {
  it("is a compact table; one shared SKU is written once below it", () => {
    render(
      <ColorLegend
        rows={[row({ key: "a" }), row({ key: "b", order: "SO-2", cartonCm: "60 × 40 × 50" })]}
        productNames={new Map([["SKU-A", "Ly giấy"]])}
      />,
    );
    expect(screen.getByText("SO-2")).toBeInTheDocument();
    expect(screen.getByText(L.cartonBySize("60 × 40 × 50"))).toBeInTheDocument();
    expect(screen.queryAllByText("SKU-A")).toHaveLength(0);
    expect(screen.getByText(L.singleProduct("Ly giấy (SKU-A)"))).toBeInTheDocument();
    expect(screen.queryByText(L.product)).not.toBeInTheDocument();
  });

  it("adds a Mặt hàng column when SKUs differ", () => {
    render(
      <ColorLegend
        rows={[row({ key: "a" }), row({ key: "b", partName: "SKU-B" })]}
        productNames={new Map([["SKU-A", "Ly giấy"]])}
      />,
    );
    expect(screen.getByText(L.product)).toBeInTheDocument();
    expect(screen.getByText("Ly giấy")).toHaveAttribute("title", "SKU-A");
    expect(screen.getByText("SKU-B")).toBeInTheDocument();
  });

  it("keeps LPN codes out of the table; the eye button lists them one per line", async () => {
    const user = userEvent.setup();
    render(<ColorLegend rows={[row({})]} />);
    expect(screen.queryByText("LPN-1")).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: L.viewCodes(L.cartonBySize("80 × 60 × 60")) }),
    );
    const list = await screen.findByRole("list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(within(list).getByText("LPN-1")).toBeInTheDocument();
    expect(screen.getByText(L.codesTitle(2))).toBeInTheDocument();
  });
});
