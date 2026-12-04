import { describe, expect, it } from "vitest";

import {
  CODE128_PATTERNS,
  code128Bars,
  code128Checksum,
  code128Values,
  code128Widths,
} from "./code128";

describe("Code 128 bộ B", () => {
  it("bảng mẫu: 107 ký hiệu khác nhau, mỗi ký hiệu 11 module, Stop 13 module", () => {
    expect(CODE128_PATTERNS).toHaveLength(107);
    expect(new Set(CODE128_PATTERNS).size).toBe(107);
    const sum = (pattern: string) => Array.from(pattern, Number).reduce((a, b) => a + b, 0);
    CODE128_PATTERNS.slice(0, 106).forEach((pattern) => expect(sum(pattern)).toBe(11));
    expect(sum(CODE128_PATTERNS[106] ?? "")).toBe(13);
  });

  it("giá trị bộ B = mã ASCII − 32; kiểm tra = (104 + Σ giá trị × vị trí) mod 103", () => {
    // P=48, J=42, 1=17, 2=18, 3=19, C=35 → 104 + 48 + 84 + 126 + 68 + 90 + 114 + 245 = 879 → 879 mod 103 = 55
    expect(code128Values("PJJ123C")).toEqual([48, 42, 42, 17, 18, 19, 35]);
    expect(code128Checksum(code128Values("PJJ123C"))).toBe(55);
  });

  it("mã vị trí: Start B (211214) + dữ liệu + kiểm tra + Stop; tổng module = 11 × (n + 2) + 13", () => {
    const code = "BDG-A01-4-A";
    const widths = code128Widths(code);
    expect(widths.slice(0, 6)).toEqual([2, 1, 1, 2, 1, 4]);
    expect(widths.slice(-7)).toEqual([2, 3, 3, 1, 1, 1, 2]);
    expect(widths.reduce((a, b) => a + b, 0)).toBe(11 * (code.length + 2) + 13);
  });

  it("đặt vạch: bắt đầu sau vùng trắng, nối tiếp không chồng nhau, tổng = module + 2 × vùng trắng", () => {
    const { bars, modules } = code128Bars("A01", 10);
    const widths = code128Widths("A01");
    expect(bars[0]).toEqual({ x: 10, width: widths[0] });
    expect(bars[1]?.x).toBe(10 + (widths[0] ?? 0) + (widths[1] ?? 0));
    expect(bars).toHaveLength(Math.ceil(widths.length / 2));
    expect(modules).toBe(widths.reduce((a, b) => a + b, 0) + 20);
  });

  it("ký tự ngoài ASCII in được → lỗi, không in sai mã", () => {
    expect(() => code128Widths("Kệ")).toThrow(RangeError);
  });
});
