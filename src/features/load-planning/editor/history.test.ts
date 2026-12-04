import { describe, expect, it } from "vitest";

import { LOAD_PLANNING_LIMITS } from "@/constants";

import { editorState } from "../__fixtures__/editor";

import { historyReducer, initHistory, isDirty } from "./history";

import type { EditCommand } from "./types";

const toTray: EditCommand = { kind: "toTray", seq: 1, refs: ["BOX-001"] };
const nudge: EditCommand = { kind: "nudge", seq: 1, refs: ["BOX-002"], axis: "z", dir: 1 };

describe("editor history", () => {
  it("starts clean, becomes dirty on an edit and clean again after undoing it", () => {
    let h = initHistory(editorState());
    expect(isDirty(h)).toBe(false);
    h = historyReducer(h, { type: "edit", command: toTray });
    expect(isDirty(h)).toBe(true);
    expect(h.present.tray).toHaveLength(2);
    h = historyReducer(h, { type: "undo" });
    expect(isDirty(h)).toBe(false);
    expect(h.present).toBe(h.baseline);
  });

  it("redo reapplies an undone step and a new edit clears the redo branch", () => {
    let h = initHistory(editorState());
    h = historyReducer(h, { type: "edit", command: toTray });
    const afterTray = h.present;
    h = historyReducer(h, { type: "undo" });
    h = historyReducer(h, { type: "redo" });
    expect(h.present).toBe(afterTray);
    h = historyReducer(h, { type: "undo" });
    h = historyReducer(h, { type: "edit", command: nudge });
    expect(h.future).toEqual([]);
    const same = historyReducer(h, { type: "redo" });
    expect(same).toBe(h);
  });

  it("undo and redo with nothing to do return the same history object", () => {
    const h = initHistory(editorState());
    expect(historyReducer(h, { type: "undo" })).toBe(h);
    expect(historyReducer(h, { type: "redo" })).toBe(h);
  });

  it("a rejected edit changes nothing but leaves a notice that re-fires for the same reason", () => {
    let h = initHistory(editorState());
    const blocked: EditCommand = { kind: "nudge", seq: 1, refs: ["BOX-002"], axis: "x", dir: -1 };
    h = historyReducer(h, { type: "edit", command: blocked });
    expect(h.present).toBe(h.baseline);
    expect(h.past).toEqual([]);
    expect(h.notice).toEqual({ reason: "nudgeBlocked", id: 1 });
    h = historyReducer(h, { type: "edit", command: blocked });
    expect(h.notice).toEqual({ reason: "nudgeBlocked", id: 2 });
    h = historyReducer(h, { type: "edit", command: nudge });
    expect(h.notice).toBeNull();
  });

  it("keeps at most editorHistoryMax steps and stays dirty after undoing all of them", () => {
    let h = initHistory(editorState());
    // The first step (a box to the tray) is never undone back to baseline once trimmed, so the layout stays different
    h = historyReducer(h, { type: "edit", command: toTray });
    const total = LOAD_PLANNING_LIMITS.editorHistoryMax + 9;
    for (let i = 0; i < total; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      h = historyReducer(h, {
        type: "edit",
        command: { kind: "nudge", seq: 1, refs: ["BOX-002"], axis: "z", dir },
      });
    }
    expect(h.past).toHaveLength(LOAD_PLANNING_LIMITS.editorHistoryMax);
    for (let i = 0; i < LOAD_PLANNING_LIMITS.editorHistoryMax; i++)
      h = historyReducer(h, { type: "undo" });
    expect(h.past).toEqual([]);
    expect(isDirty(h)).toBe(true);
  });

  it("reset starts over from a new state", () => {
    let h = initHistory(editorState());
    h = historyReducer(h, { type: "edit", command: toTray });
    const fresh = editorState({ tray: [] });
    h = historyReducer(h, { type: "reset", state: fresh });
    expect(h.present).toBe(fresh);
    expect(isDirty(h)).toBe(false);
    expect(h.past).toEqual([]);
  });

  it("is dirty by CONTENT: moving a box out and back (or to the tray and back in) is not a change", () => {
    let h = initHistory(editorState());
    h = historyReducer(h, {
      type: "edit",
      command: { kind: "nudge", seq: 1, refs: ["BOX-002"], axis: "z", dir: 1 },
    });
    expect(isDirty(h)).toBe(true);
    h = historyReducer(h, {
      type: "edit",
      command: { kind: "nudge", seq: 1, refs: ["BOX-002"], axis: "z", dir: -1 },
    });
    expect(h.present).not.toBe(h.baseline);
    expect(isDirty(h)).toBe(false);
    // tray round trip changes the box order inside the vehicle but not the layout
    let t = initHistory(editorState());
    t = historyReducer(t, { type: "edit", command: toTray });
    const parcel = t.present.tray.find((p) => p.ref === "BOX-001");
    const original = t.baseline.vehicles[0].boxes.find((b) => b.ref === "BOX-001");
    if (!parcel || !original) throw new Error("setup");
    const { xMm, yMm, zMm, wMm, hMm, dMm, orientation } = original;
    t = historyReducer(t, {
      type: "edit",
      command: {
        kind: "place",
        seq: 1,
        ref: "BOX-001",
        placement: { xMm, yMm, zMm, wMm, hMm, dMm, orientation },
      },
    });
    expect(isDirty(t)).toBe(false);
  });

  it("merges nudges of the same selection within the coalesce window into ONE undo step", () => {
    let h = initHistory(editorState());
    let dir: 1 | -1 = 1;
    const nudgeAt = (at: number, refs = ["BOX-002"]) => {
      h = historyReducer(h, { type: "edit", command: { ...nudge, refs, dir }, at });
      dir = dir === 1 ? -1 : 1;
    };
    nudgeAt(0);
    nudgeAt(100);
    nudgeAt(200);
    expect(h.past).toHaveLength(1);
    // a pause longer than the window starts a new step
    nudgeAt(200 + LOAD_PLANNING_LIMITS.nudgeCoalesceMs + 1);
    expect(h.past).toHaveLength(2);
    // another selection never merges
    h = historyReducer(h, {
      type: "edit",
      command: { ...nudge, refs: ["BOX-001"], dir: 1 },
      at: 1500,
    });
    expect(h.past).toHaveLength(3);
    // without a timestamp nothing merges
    h = historyReducer(h, { type: "edit", command: { ...nudge, refs: ["BOX-001"], dir: -1 } });
    h = historyReducer(h, { type: "edit", command: { ...nudge, refs: ["BOX-001"], dir: 1 } });
    expect(h.past).toHaveLength(5);
  });

  it("dismissNotice clears a rejected-edit notice and is a no-op without one", () => {
    let h = initHistory(editorState());
    const same = historyReducer(h, { type: "dismissNotice" });
    expect(same).toBe(h);
    h = historyReducer(h, { type: "edit", command: { kind: "settle", seq: 1 } });
    expect(h.notice?.reason).toBe("nothingToSettle");
    h = historyReducer(h, { type: "dismissNotice" });
    expect(h.notice).toBeNull();
  });
});
