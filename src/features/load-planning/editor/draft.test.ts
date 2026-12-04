import { afterEach, describe, expect, it } from "vitest";

import { editorState } from "../__fixtures__/editor";

import { applyEdit } from "./apply";
import { clearDraft, loadDraft, saveDraft } from "./draft";
import { placementSignature } from "./payload";

afterEach(() => window.sessionStorage.clear());

function edited() {
  const base = editorState();
  const moved = applyEdit(base, { kind: "nudge", seq: 1, refs: ["BOX-002"], axis: "z", dir: 1 });
  const tray = applyEdit(moved.ok ? moved.state : base, {
    kind: "toTray",
    seq: 1,
    refs: ["BOX-001"],
  });
  if (!moved.ok || !tray.ok) throw new Error("rejected");
  return { base, edited: tray.state };
}

describe("editor draft (sessionStorage)", () => {
  it("restores the saved layout onto a freshly opened state of the same plan version", () => {
    const { edited: draft } = edited();
    saveDraft("plan-1", 7, draft);
    const restored = loadDraft("plan-1", 7, editorState());
    expect(restored).not.toBeNull();
    expect(placementSignature(restored!)).toBe(placementSignature(draft));
  });

  it("ignores a draft of another version or plan, a stale parcel set, and a draft equal to the opened state", () => {
    const { edited: draft } = edited();
    saveDraft("plan-1", 7, draft);
    expect(loadDraft("plan-1", 8, editorState())).toBeNull();
    expect(loadDraft("plan-2", 7, editorState())).toBeNull();
    expect(loadDraft("plan-1", 7, editorState({ tray: [] }))).toBeNull();
    saveDraft("plan-3", 1, editorState());
    expect(loadDraft("plan-3", 1, editorState())).toBeNull();
  });

  it("clearDraft removes it and broken storage content is treated as no draft", () => {
    const { edited: draft } = edited();
    saveDraft("plan-1", 7, draft);
    clearDraft("plan-1");
    expect(loadDraft("plan-1", 7, editorState())).toBeNull();
    window.sessionStorage.setItem("load-plan-editor-draft:plan-1", "{not json");
    expect(loadDraft("plan-1", 7, editorState())).toBeNull();
  });
});
