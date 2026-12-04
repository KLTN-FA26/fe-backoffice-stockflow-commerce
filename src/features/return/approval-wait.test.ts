import { describe, expect, it } from "vitest";

import { returnApprovalWait } from "./lifecycle";

describe("four eyes approval explanation", () => {
  it("asks for another Sales employee when the viewer created the return", () => {
    expect(
      returnApprovalWait({ status: "REQUESTED", channel: "BACK_OFFICE", requestedBy: "me" }, "me"),
    ).toBe("Cần một Sale khác duyệt");
    expect(
      returnApprovalWait(
        { status: "REQUESTED", channel: "BACK_OFFICE", requestedBy: "other" },
        "me",
      ),
    ).toBeNull();
  });
  it("waits for accounting when the viewer proposed the settlement", () => {
    expect(
      returnApprovalWait({ status: "SETTLEMENT_PENDING", resolution: { proposedBy: "me" } }, "me"),
    ).toBe("Chờ Kế toán duyệt");
  });
  it("does not invent a wait before knowing the viewer", () => {
    expect(
      returnApprovalWait({ status: "REQUESTED", channel: "BACK_OFFICE", requestedBy: "me" }, null),
    ).toBeNull();
  });
});
