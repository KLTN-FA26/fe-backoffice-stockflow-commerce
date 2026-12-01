import { describe, expect, it } from "vitest";

import { codeHref, splitAnswerText } from "./answer-codes";
import { pushRecentError, shouldRecordError } from "./recent-errors";

import { ApiError } from "@/lib/api/error";

describe("codeHref", () => {
  it("mã đơn → danh sách đơn lọc theo mã (FE chỉ có chi tiết theo UUID)", () => {
    expect(codeHref("SO-20261117-000123")).toBe("/admin/orders?q=SO-20261117-000123");
  });
  it("mã thùng → màn Thùng hàng mở sẵn chi tiết", () => {
    expect(codeHref("LPN-20261110-000001")).toBe(
      "/admin/inventory/cartons?lpn=LPN-20261110-000001",
    );
  });
  it("mã khác → null", () => {
    expect(codeHref("CUP-A")).toBeNull();
    expect(codeHref("SO-")).toBeNull();
  });
});

describe("splitAnswerText", () => {
  it("tách mã thành link, chữ giữ nguyên", () => {
    expect(splitAnswerText("Đơn SO-20261117-000123 đang chờ.", [])).toEqual([
      { kind: "text", value: "Đơn " },
      { kind: "code", value: "SO-20261117-000123", href: "/admin/orders?q=SO-20261117-000123" },
      { kind: "text", value: " đang chờ." },
    ]);
  });
  it("mã chưa kiểm KHÔNG thành link, chuỗi dài thắng", () => {
    const segments = splitAnswerText("SO-9 và 128,4 triệu", ["SO-9", "128", "128,4 triệu"]);
    expect(segments).toEqual([
      { kind: "unverified", value: "SO-9" },
      { kind: "text", value: " và " },
      { kind: "unverified", value: "128,4 triệu" },
    ]);
  });
  it("ký tự đặc biệt của regex trong chuỗi chưa kiểm không làm vỡ", () => {
    expect(splitAnswerText("Giá (x+1)?", ["(x+1)?"])).toEqual([
      { kind: "text", value: "Giá " },
      { kind: "unverified", value: "(x+1)?" },
    ]);
  });
});

describe("Lỗi gần đây — hàm thuần", () => {
  it("mới nhất lên đầu, không trùng, tối đa N", () => {
    const e = (code: string, message = code) => ({ code, message });
    expect(pushRecentError([e("A"), e("B")], e("B", "mới"), 3)).toEqual([e("B", "mới"), e("A")]);
    expect(pushRecentError([e("A"), e("B"), e("C")], e("D"), 3)).toEqual([e("D"), e("A"), e("B")]);
  });
  it("chỉ ghi lỗi nghiệp vụ có mã: bỏ lỗi của trợ lý, mất mạng, HTTP_xxx, 401", () => {
    expect(shouldRecordError(new ApiError(409, "LOAD_HANDOVER_BLOCKED", "x"))).toBe(true);
    expect(shouldRecordError(new ApiError(409, "ASSISTANT_BUSY", "x"))).toBe(false);
    expect(shouldRecordError(new ApiError(0, "NETWORK_ERROR", "x"))).toBe(false);
    expect(shouldRecordError(new ApiError(500, "HTTP_500", "x"))).toBe(false);
    expect(shouldRecordError(new ApiError(401, "UNAUTHORIZED", "x"))).toBe(false);
    expect(shouldRecordError(new Error("x"))).toBe(false);
  });
});
