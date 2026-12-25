import { describe, expect, it } from "vitest";

import { stepWindow } from "./step-window";

describe("stepWindow", () => {
  it("shows every step when they fit one row", () => {
    expect(stepWindow(6, 2)).toBeNull();
  });
  it("keeps the last done step, the current one and the next two", () => {
    expect(stepWindow(10, 4)).toEqual({ from: 3, to: 7 });
  });
  it("starts at the first step and ends at the last one", () => {
    expect(stepWindow(10, 0)).toEqual({ from: 0, to: 4 });
    expect(stepWindow(10, 10)).toEqual({ from: 6, to: 10 });
  });
  it("widens for a step that must stay in view", () => {
    expect(stepWindow(10, 4, [8])).toEqual({ from: 3, to: 9 });
  });
});
