import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";

import { TRAY_PARCEL } from "../../__fixtures__/editor";
import { trayLines } from "../../editor/selectors";
import { buildColorMap } from "../../lib/palette";

import { TrayPanel } from "./TrayPanel";

import type { TrayPanelProps } from "./TrayPanel";

const T = UI_LABELS.loadPlan.editor.tray;
const ghost = {
  id: "g1",
  xMm: 0,
  yMm: 0,
  zMm: 0,
  wMm: 500,
  hMm: 300,
  dMm: 400,
  orientation: "LWH" as const,
  supportRatio: 1,
};

function props(over: Partial<TrayPanelProps> = {}): TrayPanelProps {
  const lines = trayLines([TRAY_PARCEL]);
  return {
    lines,
    colorMap: buildColorMap(["Thùng BOX"]),
    selectedKey: lines[0].key,
    flaggedKeys: new Set(),
    orientation: null,
    preferred: null,
    overweight: false,
    ghosts: [ghost],
    vehicleSeq: 1,
    onPlace: vi.fn(),
    onActiveSpot: vi.fn(),
    computing: false,
    onPick: vi.fn(),
    onOrientation: vi.fn(),
    ...over,
  };
}

describe("TrayPanel", () => {
  it("moves focus to the tray heading when the last carton of the line is placed", () => {
    const { rerender } = render(<TrayPanel {...props()} />);
    const list = screen.getByRole("listbox");
    list.focus();
    expect(list).toHaveFocus();
    rerender(<TrayPanel {...props({ lines: [], selectedKey: null, ghosts: [] })} />);
    expect(screen.getByRole("heading", { name: `${T.title} (0)` })).toHaveFocus();
  });

  it("does not steal focus when the line is just deselected (tray unchanged)", () => {
    const { rerender } = render(<TrayPanel {...props()} />);
    rerender(<TrayPanel {...props({ selectedKey: null, ghosts: [] })} />);
    expect(screen.getByRole("heading", { name: `${T.title} (1)` })).not.toHaveFocus();
  });

  it("names the real reason when no cell is offered: payload, not 'no space'", () => {
    const { rerender } = render(<TrayPanel {...props({ ghosts: [], overweight: true })} />);
    expect(screen.getByText(T.overweight)).toBeInTheDocument();
    rerender(<TrayPanel {...props({ ghosts: [], overweight: false })} />);
    expect(screen.getByText(T.noSpots)).toBeInTheDocument();
  });

  it("offers 'Hướng cũ' first when the carton has a previous orientation", () => {
    render(<TrayPanel {...props({ preferred: "LWH" })} />);
    expect(screen.getByRole("button", { name: T.previousOrientation })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: T.allOrientations })).toBeInTheDocument();
  });
});
