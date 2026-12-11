import { describe, expect, it } from "vitest";

import { DRIVER_FIELD_MESSAGES as MSG } from "@/constants";

import {
  driverCreateSchema,
  driverTransferSchema,
  driverUpdateSchema,
  normalizePhone,
} from "./input-schemas";

const valid = {
  warehouseId: "w1",
  userId: "u1",
  licenseClass: "C1",
  phone: " 0901 234.567 ",
  note: " ",
};

const firstIssue = (overrides: Partial<typeof valid>) => {
  const result = driverCreateSchema.safeParse({ ...valid, ...overrides });
  return result.success ? undefined : result.error.issues[0]?.message;
};

describe("driverCreateSchema — phản chiếu DriverRequest (docs 09 §3)", () => {
  it("điện thoại bỏ dấu cách / chấm; ghi chú trống bỏ đi", () => {
    expect(driverCreateSchema.parse(valid)).toEqual({
      warehouseId: "w1",
      userId: "u1",
      licenseClass: "C1",
      phone: "0901234567",
      note: undefined,
    });
  });

  it("bắt buộc kho, tài khoản, hạng bằng, điện thoại", () => {
    expect(firstIssue({ warehouseId: "" })).toBe(MSG.warehouseRequired);
    expect(firstIssue({ userId: "" })).toBe(MSG.userRequired);
    expect(firstIssue({ licenseClass: "" })).toBe(MSG.licenseRequired);
    expect(firstIssue({ phone: "  " })).toBe(MSG.phoneRequired);
  });

  it("hạng bằng ngoài tập BE nhận bị từ chối", () => {
    expect(firstIssue({ licenseClass: "A1" })).toBe(MSG.licenseRequired);
    expect(firstIssue({ licenseClass: "DE" })).toBeUndefined();
  });

  it("điện thoại 8–15 chữ số, cho phép + đầu", () => {
    expect(firstIssue({ phone: "+84901234567" })).toBeUndefined();
    expect(firstIssue({ phone: "1234567" })).toBe(MSG.phoneShape);
    expect(firstIssue({ phone: "1234567890123456" })).toBe(MSG.phoneShape);
    expect(firstIssue({ phone: "09a1234567" })).toBe(MSG.phoneShape);
    expect(firstIssue({ phone: "84+901234567" })).toBe(MSG.phoneShape);
  });

  it("ghi chú tối đa 500 ký tự", () => {
    expect(firstIssue({ note: "x".repeat(501) })).toBe(MSG.noteTooLong);
  });
});

describe("driverUpdateSchema — không có tài khoản / kho", () => {
  it("chỉ giữ hạng bằng, điện thoại, ghi chú", () => {
    expect(driverUpdateSchema.parse({ ...valid, note: "ca đêm" })).toEqual({
      licenseClass: "C1",
      phone: "0901234567",
      note: "ca đêm",
    });
  });
});

describe("driverTransferSchema (q5)", () => {
  const schema = driverTransferSchema("w1");
  it("kho đích khác kho hiện tại, lý do bắt buộc", () => {
    expect(schema.safeParse({ toWarehouseId: "w2", reason: "Điều động" }).success).toBe(true);
    const same = schema.safeParse({ toWarehouseId: "w1", reason: "x" });
    expect(same.success ? undefined : same.error.issues[0]?.message).toBe(MSG.sameWarehouse);
    const blank = schema.safeParse({ toWarehouseId: "w2", reason: "  " });
    expect(blank.success ? undefined : blank.error.issues[0]?.message).toBe(MSG.reasonRequired);
  });
});

describe("normalizePhone", () => {
  it("bỏ dấu cách, chấm, gạch", () => {
    expect(normalizePhone(" +84 90-123.4567 ")).toBe("+84901234567");
  });
});
