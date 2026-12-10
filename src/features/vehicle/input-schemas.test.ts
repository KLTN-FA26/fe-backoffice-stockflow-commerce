import { describe, expect, it } from "vitest";

import { VEHICLE_FIELD_MESSAGES as MSG } from "@/constants";

import { plateKeyOf, vehicleFormSchema, vehicleTransferSchema } from "./input-schemas";

const valid = {
  plate: " 29c-123.45 ",
  vehicleTypeId: "t1",
  warehouseId: "w1",
  status: "AVAILABLE" as const,
  note: " ",
};

const firstIssue = (overrides: Partial<typeof valid>) => {
  const result = vehicleFormSchema.safeParse({ ...valid, ...overrides });
  return result.success ? undefined : result.error.issues[0]?.message;
};

describe("vehicleFormSchema — phản chiếu VehicleRequest (docs 09 BR-48)", () => {
  it("biển số viết hoa, cắt khoảng trắng; ghi chú trống bỏ đi", () => {
    expect(vehicleFormSchema.parse(valid)).toEqual({
      plate: "29C-123.45",
      vehicleTypeId: "t1",
      warehouseId: "w1",
      status: "AVAILABLE",
      note: undefined,
    });
  });

  it("BR-48: khoá chống trùng là chữ và số của biển số", () => {
    expect(plateKeyOf("29c-123.45")).toBe("29C12345");
    expect(plateKeyOf("29C 12345")).toBe("29C12345");
  });

  it("biển số sai dạng hoặc quá ít chữ số bị từ chối", () => {
    expect(firstIssue({ plate: "" })).toBe(MSG.plateRequired);
    expect(firstIssue({ plate: "29C/12345" })).toBe(MSG.plateShape);
    expect(firstIssue({ plate: "29-1" })).toBe(MSG.plateKeyLength);
  });

  it("bắt buộc loại xe và kho", () => {
    expect(firstIssue({ vehicleTypeId: "" })).toBe(MSG.typeRequired);
    expect(firstIssue({ warehouseId: "" })).toBe(MSG.warehouseRequired);
  });
});

describe("vehicleTransferSchema — chuyển kho một bước (chốt 10/12/2026)", () => {
  const schema = vehicleTransferSchema("w1");
  it("kho đích phải khác kho hiện tại", () => {
    const result = schema.safeParse({ toWarehouseId: "w1", reason: "Điều xe" });
    expect(result.success ? undefined : result.error.issues[0]?.message).toBe(MSG.sameWarehouse);
  });
  it("bắt buộc lý do", () => {
    const result = schema.safeParse({ toWarehouseId: "w2", reason: "  " });
    expect(result.success ? undefined : result.error.issues[0]?.message).toBe(MSG.reasonRequired);
  });
  it("hợp lệ", () => {
    expect(schema.parse({ toWarehouseId: "w2", reason: " Điều xe ra Bắc " }).reason).toBe(
      "Điều xe ra Bắc",
    );
  });
});
