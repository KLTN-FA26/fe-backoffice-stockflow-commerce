import { describe, expect, it } from "vitest";

import { formatVND } from "@/lib/format";

import { historyNoteOf } from "../selectors";

describe("historyNoteOf", () => {
  it("bộ nhận giá từ bảng giá: câu của hệ thống đọc bằng tiếng Việt", () => {
    expect(historyNoteOf({ note: "Plate price list: 3 x 900000" })).toBe(
      `Theo bảng giá: 3 bản × ${formatVND(900_000)}`,
    );
  });
  it("chữ người nhập giữ nguyên, không có thì trống", () => {
    expect(historyNoteOf({ note: "Báo giá mới của xưởng" })).toBe("Báo giá mới của xưởng");
    expect(historyNoteOf({ note: null })).toBeNull();
  });
});
