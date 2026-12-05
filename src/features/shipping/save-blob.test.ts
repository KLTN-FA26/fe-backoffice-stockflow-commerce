import { afterEach, describe, expect, it, vi } from "vitest";

import { deliveryNoteFileName } from "./delivery-note-api";

afterEach(() => vi.restoreAllMocks());

describe("deliveryNoteFileName", () => {
  it("is built from the shipment code, safe for a file system", () => {
    expect(deliveryNoteFileName("SO-20261117-000003-S1")).toBe(
      "bien-ban-giao-nhan-SO-20261117-000003-S1.pdf",
    );
    expect(deliveryNoteFileName(" a/b c ")).toBe("bien-ban-giao-nhan-a_b_c.pdf");
  });
});
