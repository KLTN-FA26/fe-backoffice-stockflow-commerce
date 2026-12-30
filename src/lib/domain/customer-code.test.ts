import { describe, expect, it } from "vitest";

import { customerCodeLabel } from "./customer-code";

describe("customerCodeLabel", () => {
  it.each([
    ["0317000001", "Mã số thuế"],
    ["0317000001-002", "Mã số thuế"],
    ["KH8EBC71C9", "Mã khách hàng"],
  ])("%s → %s", (code, label) => {
    expect(customerCodeLabel(code)).toBe(label);
  });
});
