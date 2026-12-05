import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { editorState, TRAY_PARCEL } from "../__fixtures__/editor";

import { useEditor } from "./use-editor";

describe("useEditor", () => {
  it("offers no landing cells in a vehicle that cannot carry the parcel, and says why via `overweight`", async () => {
    const heavy = { ...TRAY_PARCEL, weightKg: 95 };
    const { result } = renderHook(() => useEditor(editorState({ tray: [heavy] })));
    const key = result.current.lines[0].key;
    act(() => result.current.pickTrayLine(key));
    await waitFor(() => expect(result.current.computing).toBe(false));
    // vehicle 1 holds 2 x 10 kg of 100 → 95 more would exceed it
    expect(result.current.overweight).toBe(true);
    expect(result.current.ghosts).toEqual([]);
    // vehicle 2 holds 5 kg: 5 + 95 = 100 fits
    act(() => result.current.selectVehicle(2));
    await waitFor(() => expect(result.current.ghosts.length).toBeGreaterThan(0));
    expect(result.current.overweight).toBe(false);
  });

  it("picking a tray line switches the empty-space view off so the green cells show", async () => {
    const { result } = renderHook(() => useEditor(editorState()));
    act(() => result.current.toggleEmpty());
    expect(result.current.showEmpty).toBe(true);
    act(() => result.current.pickTrayLine(result.current.lines[0].key));
    expect(result.current.showEmpty).toBe(false);
    expect(result.current.trayLine).not.toBeNull();
    await waitFor(() => expect(result.current.ghosts.length).toBeGreaterThan(0));
  });

  it("a background click drops the box selection but keeps the tray line being placed", () => {
    const { result } = renderHook(() => useEditor(editorState()));
    act(() => result.current.pickTrayLine(result.current.lines[0].key));
    act(() => result.current.clearPicked());
    expect(result.current.trayLine).not.toBeNull();
    act(() => result.current.clearSelection());
    expect(result.current.trayLine).toBeNull();
  });

  it("clears a stale notice when the selection, vehicle or mode changes", () => {
    const { result } = renderHook(() => useEditor(editorState()));
    act(() => result.current.settle());
    expect(result.current.notice).not.toBeNull();
    act(() => result.current.toggleEmpty());
    expect(result.current.notice).toBeNull();
    act(() => result.current.toggleEmpty());
    act(() => result.current.settle());
    act(() => result.current.pickBox("BOX-001", false));
    expect(result.current.notice).toBeNull();
    act(() => result.current.settle());
    act(() => result.current.selectVehicle(2));
    expect(result.current.notice).toBeNull();
  });

  it("a carton put back after the tray comes back in its previous orientation first", async () => {
    const { result } = renderHook(() => useEditor(editorState()));
    act(() => result.current.pickBox("BOX-001", false));
    act(() => result.current.toTray());
    act(() =>
      result.current.pickTrayLine(
        result.current.lines.find((l) => l.parcels.some((p) => p.ref === "BOX-001"))!.key,
      ),
    );
    await waitFor(() => expect(result.current.computing).toBe(false));
    expect(result.current.preferred).toBe("LWH");
    expect(result.current.ghosts.length).toBeGreaterThan(0);
    expect(result.current.ghosts.every((g) => g.orientation === "LWH")).toBe(true);
  });
});

describe("useEditor allToTray", () => {
  it("sends every box of the current vehicle to the tray in one undo step", () => {
    const { result } = renderHook(() => useEditor(editorState()));
    const before = result.current.vehicle.boxes.length;
    expect(before).toBeGreaterThan(1);
    act(() => result.current.allToTray());
    expect(result.current.vehicle.boxes).toHaveLength(0);
    expect(result.current.state.tray.length).toBe(1 + before);
    act(() => result.current.undo());
    expect(result.current.vehicle.boxes).toHaveLength(before);
    expect(result.current.state.tray).toHaveLength(1);
  });
});
