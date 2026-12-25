import { describe, expect, it } from "vitest";

import { scanPreviewSchema } from "./scan-preview-schemas";
import { scanPreviewLine } from "./scan-preview";

const parse = (value: unknown) => scanPreviewSchema.parse(value);

describe("scanPreviewLine — một dòng kết quả Thử quét trên chuyến (SPEC §6.2)", () => {
  it("nhãn mới nhất của thùng trên xe này: 'Nhãn C3-V2 · đơn SO-1 · xe này'", () => {
    expect(
      scanPreviewLine(
        parse({
          kind: "LABEL",
          code: "PKG-SO-1-3-V2",
          labelCode: "PKG-SO-1-3",
          scannedVersion: 2,
          currentVersion: 2,
          current: true,
          orderNumber: "SO-1",
          packageNo: 3,
          inThisContext: true,
        }),
      ),
    ).toEqual({ text: "Nhãn C3-V2 · đơn SO-1 · xe này", tone: "ok" });
  });

  it("nhãn cũ: 'Nhãn cũ v1 · mới nhất v2'", () => {
    expect(
      scanPreviewLine(
        parse({
          kind: "LABEL",
          scannedVersion: 1,
          currentVersion: 2,
          current: false,
          inThisContext: true,
        }),
      ),
    ).toEqual({ text: "Nhãn cũ v1 · mới nhất v2", tone: "warn" });
  });

  it("thùng của xe khác trong kế hoạch: 'Thùng của xe khác (LD-2)'", () => {
    expect(
      scanPreviewLine(
        parse({ kind: "LABEL", current: true, inThisContext: false, loadCode: "LD-2" }),
      ),
    ).toEqual({ text: "Thùng của xe khác (LD-2)", tone: "warn" });
  });

  it("LPN: 'Đây là LPN'; mã lạ hoặc kind lạ: 'Không nhận ra mã'", () => {
    expect(scanPreviewLine(parse({ kind: "LPN", lpn: "LPN-1" })).text).toBe("Đây là LPN");
    expect(scanPreviewLine(parse({ kind: "UNKNOWN" })).text).toBe("Không nhận ra mã");
    expect(scanPreviewLine(parse({ kind: "SOMETHING_NEW" })).text).toBe("Không nhận ra mã");
  });
});
