import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LOAD_PLAN_UNPLACED_REASON_LABELS, UI_LABELS } from "@/constants";

import { unplacedParcel } from "../../__fixtures__/plans";
import { UnplacedTable } from "./UnplacedTable";

import type { PlanParcel } from "../../plan-types";

afterEach(cleanup);

const U = UI_LABELS.loadPlan.detail.unplaced;
const cartons = (n: number, overrides: Partial<PlanParcel> = {}): PlanParcel[] =>
  Array.from({ length: n }, (_, i) => ({
    ...unplacedParcel("NO_SPACE", i + 1),
    partName: "LYG12-NEX",
    productName: "Ly giấy 2 lớp in logo - 12 oz",
    lengthMm: 600,
    widthMm: 400,
    heightMm: 500,
    weightKg: 8.6,
    ...overrides,
  }));

function renderTable(parcels: PlanParcel[], returnable = false, selected: string[] = []) {
  const onToggle = vi.fn();
  render(
    <UnplacedTable
      parcels={parcels}
      returnable={returnable}
      selected={new Set(selected)}
      onToggle={onToggle}
    />,
  );
  return { onToggle };
}

describe("UnplacedTable — grouping", () => {
  it("shows 13 identical parcels as ONE row: name, description, count, size, kg each and total, reason", () => {
    renderTable(cartons(13));
    expect(screen.getAllByRole("row")).toHaveLength(2); // header + one group
    const row = screen.getAllByRole("row")[1];
    expect(within(row).getByText("LYG12-NEX")).toBeInTheDocument();
    expect(within(row).getByText("Ly giấy 2 lớp in logo - 12 oz")).toBeInTheDocument();
    expect(within(row).getByText(/13 thùng/)).toBeInTheDocument();
    expect(within(row).getByText("60×40×50")).toBeInTheDocument();
    expect(within(row).getByText(/8,6 kg\/thùng/)).toBeInTheDocument();
    expect(within(row).getByText(/tổng 111,8 kg/)).toBeInTheDocument();
    expect(within(row).getByText(LOAD_PLAN_UNPLACED_REASON_LABELS.NO_SPACE)).toBeInTheDocument();
  });

  it("a single parcel keeps the old row: its code, no count, no code list", () => {
    renderTable(cartons(1));
    expect(screen.getByText("PKG-U1")).toBeInTheDocument();
    expect(screen.queryByText(/thùng$/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Xem/ })).not.toBeInTheDocument();
  });

  it("parcels that differ in size stay on separate rows", () => {
    renderTable([
      ...cartons(2),
      ...cartons(1, { heightMm: 400, packageId: "x", labelCode: "PKG-X" }),
    ]);
    expect(screen.getAllByRole("row")).toHaveLength(3);
  });

  it("a parcel with no reason (plan not calculated yet) says 'Chưa tính xếp xe', not a dash", () => {
    renderTable(cartons(3, { unplacedReason: null }));
    expect(screen.getByText(U.notCalculated)).toBeInTheDocument();
    expect(U.notCalculated).toBe("Chưa tính xếp xe");
    expect(screen.queryByText("—")).not.toBeInTheDocument();
  });
});

describe("UnplacedTable — list of codes", () => {
  it("'Xem n mã' opens every code in monospace with a copy button per code and one for all", async () => {
    const user = userEvent.setup();
    renderTable(cartons(13));
    await user.click(screen.getByRole("button", { name: U.viewCodes(13) }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(U.codesTitle("LYG12-NEX", 13))).toBeInTheDocument();
    const code = within(dialog).getByText("PKG-U13");
    expect(code.className).toMatch(/font-mono/);
    // 13 per-code buttons + the one for all codes
    expect(within(dialog).getAllByRole("button", { name: /^Sao chép / })).toHaveLength(14);
    expect(within(dialog).getByText(U.copyAll(13))).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: U.close }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("copies the codes one per line", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    renderTable(cartons(3));
    await user.click(screen.getByRole("button", { name: U.viewCodes(3) }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Sao chép PKG-U1" }));
    expect(writeText).toHaveBeenLastCalledWith("PKG-U1");
    const all = within(dialog)
      .getAllByRole("button", { name: /^Sao chép / })
      .find((b) => b.getAttribute("aria-label")?.includes("\n"));
    await user.click(all as HTMLElement);
    expect(writeText).toHaveBeenLastCalledWith("PKG-U1\nPKG-U2\nPKG-U3");
  });

  it("per-parcel selection to return to the vehicle stays reachable from the list", async () => {
    const user = userEvent.setup();
    const { onToggle } = renderTable(cartons(3), true, []);
    await user.click(screen.getByRole("button", { name: U.viewCodes(3) }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("checkbox", { name: /PKG-U2/ }));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenCalledWith("unplaced-NO_SPACE-2");
  });

  it("no checkboxes in the list when the plan cannot take parcels back", async () => {
    const user = userEvent.setup();
    renderTable(cartons(3), false);
    await user.click(screen.getByRole("button", { name: U.viewCodes(3) }));
    expect(
      within(await screen.findByRole("dialog")).queryByRole("checkbox"),
    ).not.toBeInTheDocument();
  });
});

describe("UnplacedTable — selecting a whole group", () => {
  it("the row checkbox selects every parcel of the group", async () => {
    const user = userEvent.setup();
    const { onToggle } = renderTable(cartons(3), true, []);
    await user.click(screen.getByRole("checkbox", { name: U.selectGroupToReturn("LYG12-NEX", 3) }));
    expect(onToggle.mock.calls.map(([id]) => id)).toEqual([
      "unplaced-NO_SPACE-1",
      "unplaced-NO_SPACE-2",
      "unplaced-NO_SPACE-3",
    ]);
  });

  it("with some already ticked it ticks the rest and shows 'đã chọn k/n'; with all ticked it clears them", async () => {
    const user = userEvent.setup();
    const some = renderTable(cartons(3), true, ["unplaced-NO_SPACE-2"]);
    expect(screen.getByText(`(${U.selectedOfGroup(1, 3)})`)).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: U.selectGroupToReturn("LYG12-NEX", 3) }));
    expect(some.onToggle.mock.calls.map(([id]) => id)).toEqual([
      "unplaced-NO_SPACE-1",
      "unplaced-NO_SPACE-3",
    ]);
    cleanup();
    const all = renderTable(cartons(3), true, [
      "unplaced-NO_SPACE-1",
      "unplaced-NO_SPACE-2",
      "unplaced-NO_SPACE-3",
    ]);
    await user.click(screen.getByRole("checkbox", { name: U.selectGroupToReturn("LYG12-NEX", 3) }));
    expect(all.onToggle).toHaveBeenCalledTimes(3);
  });
});
