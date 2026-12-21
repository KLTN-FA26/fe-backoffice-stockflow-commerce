import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { templateFromModel } from "../../model3d/template-from-model";
import { PrintSheets } from "./PrintSheets";

import type { BagModel } from "../../model3d/model-types";

// CF-03 (owner decision 2026-12-21): every face at one scale (a side half as wide as the front), a 2×2 grid by default
// or one row in the order the bag unfolds, and − / + / "Vừa khung".

const bag: BagModel = {
  kind: "parametric-bag",
  widthMm: 200,
  gussetMm: 100,
  heightMm: 250,
  topFoldMm: 0,
  bottomMarginMm: 0,
  material: "kraft-brown",
};
const template = templateFromModel(bag, [
  { printAreaCode: "FRONT" },
  { printAreaCode: "BACK" },
  { printAreaCode: "LEFT" },
  { printAreaCode: "RIGHT" },
]);

beforeEach(() => {
  // The sheets' box is 1000 × 1400 px and reports it at once.
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(1400);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly done: () => void) {}
      observe() {
        this.done();
      }
      disconnect() {}
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const sheets = () => screen.getAllByRole("img", { name: /^Khuôn phẳng của / });
const widthOf = (el: HTMLElement) => parseFloat(el.style.width);
/** The `at`-th sheet on screen, in order. */
const sheetAt = (at: number) => {
  const sheet = sheets()[at];
  if (!sheet) throw new Error(`No sheet ${at}`);
  return sheet;
};
const namesOf = () => sheets().map((el) => el.getAttribute("aria-label"));

describe("PrintSheets on a bag", () => {
  it("draws every face at one scale: a side is half as wide as the front", () => {
    render(<PrintSheets template={template} model={bag} stamp="" />);
    // The grid: front, back above; the sides below.
    expect(widthOf(sheetAt(2))).toBeGreaterThan(0);
    expect(widthOf(sheetAt(0))).toBeCloseTo(2 * widthOf(sheetAt(2)), 6);
  });

  it("starts as a 2×2 grid; one row lays the faces as the bag unfolds and says it scrolls", async () => {
    const user = userEvent.setup();
    render(<PrintSheets template={template} model={bag} stamp="" />);
    const group = screen.getByRole("group", { name: "Bố cục khuôn" });
    expect(within(group).getByRole("button", { name: /Lưới 2×2/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const grid = namesOf();

    await user.click(within(group).getByRole("button", { name: /1 hàng/ }));

    const row = namesOf();
    expect(row).not.toEqual(grid);
    expect(row).toHaveLength(4);
    // The hint's line is always there (the panel keeps its height); it is shown while the row scrolls.
    expect(screen.getByText(/Cuộn ngang/)).toHaveAttribute("aria-hidden", "false");
  });

  it("+ zooms every face together, and Vừa khung brings the row back into the box", async () => {
    const user = userEvent.setup();
    render(<PrintSheets template={template} model={bag} stamp="" />);
    const before = widthOf(sheetAt(0));
    await user.click(screen.getByRole("button", { name: "Phóng to khuôn" }));
    expect(widthOf(sheetAt(0))).toBeCloseTo(before * 1.25, 6);
    expect(screen.getByText("125%")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /1 hàng/ }));
    await user.click(screen.getByRole("button", { name: "Vừa khung" }));
    expect(screen.getByText(/Cuộn ngang/)).toHaveAttribute("aria-hidden", "true");
  });
});
