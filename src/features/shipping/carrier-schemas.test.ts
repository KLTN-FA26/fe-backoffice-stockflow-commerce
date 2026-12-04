import { describe, expect, it } from "vitest";

import { SHIPPING_FIELD_MESSAGES as MSG, SHIPPING_LIMITS } from "@/constants";

import { carrierInputSchema } from "./carrier-schemas";

const firstMessage = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0]?.message;

describe("carrierInputSchema — khai báo / sửa hãng (BE CarrierRequest, BE #569)", () => {
  const valid = {
    code: "GHN",
    name: "Giao Hàng Nhanh",
    status: "ACTIVE" as const,
  };

  it("parse được; ô liên hệ rỗng → vắng", () => {
    expect(carrierInputSchema.parse({ ...valid, contactName: " ", contactPhone: "" })).toEqual({
      ...valid,
      contactName: undefined,
      contactPhone: undefined,
    });
  });

  it("mã hãng 2-32 ký tự chữ / số / - / _, bắt đầu bằng chữ hoặc số", () => {
    for (const bad of [
      "G",
      "-GHN",
      "GH N",
      "GHN!",
      "G".repeat(SHIPPING_LIMITS.carrierCodeMax + 1),
    ]) {
      expect(firstMessage(carrierInputSchema.safeParse({ ...valid, code: bad }))).toBe(
        MSG.carrierCodeInvalid,
      );
    }
    for (const good of ["GH", "ghn_01", "G".repeat(SHIPPING_LIMITS.carrierCodeMax)]) {
      expect(carrierInputSchema.safeParse({ ...valid, code: good }).success).toBe(true);
    }
  });

  it("tên hãng bắt buộc, tối đa 120 ký tự", () => {
    expect(firstMessage(carrierInputSchema.safeParse({ ...valid, name: "  " }))).toBe(
      MSG.carrierNameRequired,
    );
    expect(
      carrierInputSchema.safeParse({
        ...valid,
        name: "A".repeat(SHIPPING_LIMITS.carrierNameMax + 1),
      }).success,
    ).toBe(false);
  });

  it("trạng thái thuộc tập BE", () => {
    expect(carrierInputSchema.safeParse({ ...valid, status: "DELETED" }).success).toBe(false);
  });

  it("không còn kiểu kết nối, khoá bí mật, cấu hình API: các ô đó không đi vào dữ liệu đã parse", () => {
    const parsed = carrierInputSchema.parse({
      ...valid,
      connectionType: "API_BOOKING",
      webhookSecret: "s".repeat(16),
      apiKey: "k".repeat(8),
    });
    for (const key of ["connectionType", "webhookSecret", "apiKey", "apiEnvironment"])
      expect(parsed).not.toHaveProperty(key);
  });
});
