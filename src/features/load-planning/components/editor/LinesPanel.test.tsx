import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";

import { buildColorMap } from "../../lib/palette";

import { LinesPanel } from "./LinesPanel";

const L = UI_LABELS.loadPlan.editor.lines;
const rows = [
  { key: "k", partName: "Thùng BOX", dims: { l: 400, w: 500, h: 300 }, refs: ["A", "B", "C"] },
];
const colorMap = buildColorMap(["Thùng BOX"]);

function setup(selected: string[] = []) {
  const onMoveOut = vi.fn();
  render(<LinesPanel rows={rows} colorMap={colorMap} selected={selected} onMoveOut={onMoveOut} />);
  return {
    onMoveOut,
    input: screen.getByLabelText(`${L.qty}: Thùng BOX`),
    button: screen.getByRole("button", { name: `${L.moveOut} Thùng BOX` }),
  };
}

describe("LinesPanel quantity", () => {
  it.each(["0", "-2"])("%s disables the button instead of moving everything", async (value) => {
    const user = userEvent.setup();
    const { input, button, onMoveOut } = setup();
    await user.type(input, value);
    expect(button).toBeDisabled();
    await user.click(button);
    expect(onMoveOut).not.toHaveBeenCalled();
  });

  it("empty box keeps the 'all' shortcut; a number takes that many; too many is clamped", async () => {
    const user = userEvent.setup();
    const { input, button, onMoveOut } = setup();
    await user.click(button);
    expect(onMoveOut).toHaveBeenLastCalledWith(["A", "B", "C"]);
    await user.type(input, "2");
    await user.click(button);
    expect(onMoveOut).toHaveBeenLastCalledWith(["A", "B"]);
    await user.type(input, "99");
    await user.click(button);
    expect(onMoveOut).toHaveBeenLastCalledWith(["A", "B", "C"]);
  });

  it("defaults to the cartons selected in the 3D view, selected ones first when a number is typed", async () => {
    const user = userEvent.setup();
    const { input, button, onMoveOut } = setup(["C"]);
    expect(input).toHaveAttribute("placeholder", "1");
    await user.click(button);
    expect(onMoveOut).toHaveBeenLastCalledWith(["C"]);
    await user.type(input, "2");
    await user.click(button);
    expect(onMoveOut).toHaveBeenLastCalledWith(["C", "A"]);
  });
});
