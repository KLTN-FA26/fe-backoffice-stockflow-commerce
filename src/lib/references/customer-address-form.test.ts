import { describe, expect, it } from "vitest";

import {
  EMPTY_CUSTOMER_ADDRESS_FORM,
  customerAddressFormOf,
  customerAddressFormSchema,
  roundCoordinate,
  saveCustomerAddressInputSchema,
  streetOfSuggestion,
  toSaveCustomerAddressBody,
} from "./customer-address-form";
import { isAddressPinned } from "./customer-lookup";

import type { CustomerAddressRef } from "./customer-lookup";

const BOOK_ENTRY: CustomerAddressRef = {
  addressId: "a0000000-0000-4000-8000-000000000001",
  type: "SHIPPING",
  recipientName: "Kho A",
  phone: "0900000000",
  line1: "12 Nguyễn Huệ",
  line2: null,
  wardCode: "26734",
  wardName: "Phường Bến Nghé",
  provinceCode: "79",
  provinceName: "Thành phố Hồ Chí Minh",
  postalCode: "700000",
  defaultAddress: true,
  latitude: null,
  longitude: null,
  geoSource: null,
  version: 3,
};

const VALID = {
  ...EMPTY_CUSTOMER_ADDRESS_FORM,
  recipientName: "Chị Lan",
  phone: "0912345678",
  line1: "1 Lê Duẩn",
  provinceCode: "79",
  provinceName: "Thành phố Hồ Chí Minh",
  wardCode: "26734",
  wardName: "Phường Sài Gòn",
};

describe("Địa chỉ giao Sale gõ / ghim (VC-7, 18 BR-13)", () => {
  it("isAddressPinned: cần đủ hai toạ độ", () => {
    expect(isAddressPinned(BOOK_ENTRY)).toBe(false);
    expect(isAddressPinned({ latitude: 10.7, longitude: null })).toBe(false);
    expect(isAddressPinned({ latitude: 10.7, longitude: 106.7 })).toBe(true);
  });

  it("địa chỉ mới: SHIPPING, không mặc định; ghim tay gửi nguồn PIN", () => {
    const values = customerAddressFormSchema.parse({
      ...VALID,
      latitude: 10.781234,
      longitude: 106.701234,
      geoSource: "PIN",
    });
    const body = toSaveCustomerAddressBody(values);
    expect(body).toEqual({
      type: "SHIPPING",
      recipientName: "Chị Lan",
      phone: "0912345678",
      line1: "1 Lê Duẩn",
      wardCode: "26734",
      wardName: "Phường Sài Gòn",
      provinceCode: "79",
      provinceName: "Thành phố Hồ Chí Minh",
      countryCode: "VN",
      defaultAddress: false,
      latitude: 10.781234,
      longitude: 106.701234,
      geoSource: "PIN",
    });
    expect(saveCustomerAddressInputSchema.safeParse(body).success).toBe(true);
  });

  it("không đủ ba phần toạ độ → không gửi toạ độ nào (BR-13: đủ ba hoặc không)", () => {
    const values = customerAddressFormSchema.parse({ ...VALID, latitude: 10.7, longitude: 106.7 });
    const body = toSaveCustomerAddressBody(values);
    expect(body).not.toHaveProperty("latitude");
    expect(body).not.toHaveProperty("geoSource");
  });

  it("sửa địa chỉ có sẵn (Ghim ngay): giữ loại, mặc định, mã bưu chính, gửi version", () => {
    const form = customerAddressFormOf(BOOK_ENTRY);
    expect(form).toMatchObject({ wardCode: "26734", latitude: null, geoSource: null });
    const values = customerAddressFormSchema.parse({
      ...form,
      latitude: 10.78,
      longitude: 106.7,
      geoSource: "PIN",
    });
    expect(toSaveCustomerAddressBody(values, BOOK_ENTRY)).toMatchObject({
      type: "SHIPPING",
      defaultAddress: true,
      postalCode: "700000",
      version: 3,
      geoSource: "PIN",
    });
  });

  it("toạ độ cũ có nguồn lạ thì mở form như chưa ghim", () => {
    const form = customerAddressFormOf({
      ...BOOK_ENTRY,
      latitude: 10.78,
      longitude: 106.7,
      geoSource: "MANUAL",
    });
    expect(form).toMatchObject({ latitude: null, longitude: null, geoSource: null });
  });

  it("ghim ngoài Việt Nam bị chặn ở form (BE chỉ nhận vĩ độ 6–24, kinh độ 102–118)", () => {
    const result = customerAddressFormSchema.safeParse({
      ...VALID,
      latitude: 35.6,
      longitude: 139.7,
      geoSource: "PIN",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Ghim ngoài Việt Nam");
  });

  it("toạ độ ghim tay làm tròn 6 chữ số; phần phường / tỉnh khớp thì bỏ khỏi số nhà", () => {
    expect(roundCoordinate(10.123456789)).toBe(10.123457);
    expect(
      streetOfSuggestion("1 Lê Duẩn, Phường Sài Gòn, Thành phố Hồ Chí Minh", [
        "Thành phố Hồ Chí Minh",
        "Phường Sài Gòn",
      ]),
    ).toBe("1 Lê Duẩn");
  });
});
