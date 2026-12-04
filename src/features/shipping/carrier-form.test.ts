import { describe, expect, it } from "vitest";

import { carrierFormDefaults, carrierRequestBody } from "./carrier-form";

import type { Carrier, CarrierValues } from "./types";

const carrier = (patch: Partial<Carrier> = {}): Carrier => ({
  carrierId: "car-1",
  code: "GHN",
  name: "Giao Hàng Nhanh",
  contactName: "Lan",
  contactPhone: "0903",
  status: "ACTIVE",
  version: 3,
  ...patch,
});

const values = (patch: Partial<CarrierValues> = {}): CarrierValues => ({
  code: "GHN",
  name: "Giao Hàng Nhanh",
  contactName: undefined,
  contactPhone: "0903",
  status: "ACTIVE",
  ...patch,
});

describe("carrierFormDefaults", () => {
  it("hãng mới: ô trống, mặc định đang dùng", () => {
    expect(carrierFormDefaults(null)).toEqual({
      code: "",
      name: "",
      contactName: "",
      contactPhone: "",
      status: "ACTIVE",
    });
  });

  it("sửa hãng: điền sẵn mã, tên, liên hệ, trạng thái; trạng thái lạ → đang dùng; không có kiểu kết nối", () => {
    expect(carrierFormDefaults(carrier())).toEqual({
      code: "GHN",
      name: "Giao Hàng Nhanh",
      contactName: "Lan",
      contactPhone: "0903",
      status: "ACTIVE",
    });
    expect(carrierFormDefaults(carrier({ status: "INACTIVE" })).status).toBe("INACTIVE");
    expect(carrierFormDefaults(carrier({ status: "UNKNOWN" })).status).toBe("ACTIVE");
    expect(carrierFormDefaults(carrier())).not.toHaveProperty("connectionType");
  });
});

describe("carrierRequestBody (BE CarrierRequest, BE #569)", () => {
  it("mã, tên, liên hệ, trạng thái + version khi sửa; không còn `connection`", () => {
    expect(carrierRequestBody(values(), { version: 3 })).toEqual({
      code: "GHN",
      name: "Giao Hàng Nhanh",
      contactName: undefined,
      contactPhone: "0903",
      status: "ACTIVE",
      version: 3,
    });
    const created = carrierRequestBody(values(), {});
    expect(created.version).toBeUndefined();
    expect(created).not.toHaveProperty("connection");
  });
});
