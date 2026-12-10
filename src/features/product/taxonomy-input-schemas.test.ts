import { describe, expect, it } from "vitest";

import {
  makeBrandFormSchema,
  toBrandCreateRequest,
  toBrandUpdateRequest,
} from "./taxonomy-input-schemas";

import type { BrandFormValues } from "./taxonomy-input-schemas";

const brand = (patch: Partial<BrandFormValues> = {}): BrandFormValues => ({
  code: "gildan",
  name: "Gildan",
  logoUrl: "",
  active: true,
  ...patch,
});

const codeOk = (code: string) => makeBrandFormSchema("create").safeParse(brand({ code })).success;

describe("mã thương hiệu (@Pattern + CHECK ck_brands_code)", () => {
  it("nhận chữ, số, '_' và '-' sau khi trim + in hoa", () => {
    expect(codeOk("  gildan-us_2 ")).toBe(true);
    expect(codeOk("A")).toBe(true);
    expect(codeOk("A".repeat(50))).toBe(true);
  });

  it("chặn ký tự đầu là '-' / '_', ký tự lạ, rỗng và > 50 ký tự", () => {
    expect(codeOk("-GILDAN")).toBe(false);
    expect(codeOk("_GILDAN")).toBe(false);
    expect(codeOk("GIL DAN")).toBe(false);
    expect(codeOk("ÁO")).toBe(false);
    expect(codeOk("")).toBe(false);
    expect(codeOk("A".repeat(51))).toBe(false);
  });

  it("khi sửa không kiểm mã (bất biến, không gửi lên)", () => {
    expect(makeBrandFormSchema("edit").safeParse(brand({ code: "legacy code" })).success).toBe(
      true,
    );
  });
});

describe("tên", () => {
  it("tên bắt buộc, tối đa 255 ký tự", () => {
    const schema = makeBrandFormSchema("create");
    expect(schema.safeParse(brand({ name: "   " })).success).toBe(false);
    expect(schema.safeParse(brand({ name: "x".repeat(256) })).success).toBe(false);
    expect(schema.safeParse(brand({ name: "x".repeat(255) })).success).toBe(true);
  });
});

describe("request gửi BE", () => {
  it("tạo thương hiệu: mã chuẩn hoá, logo trống thì bỏ", () => {
    expect(toBrandCreateRequest(brand({ code: " gildan ", name: " Gildan " }))).toEqual({
      code: "GILDAN",
      name: "Gildan",
      logoUrl: undefined,
    });
  });

  it("sửa thương hiệu: luôn đủ field (PUT thay toàn bộ), không gửi mã", () => {
    const request = toBrandUpdateRequest(brand({ logoUrl: "", active: false }));
    expect(request).toEqual({ name: "Gildan", logoUrl: undefined, active: false });
    expect(Object.keys(request).sort()).toEqual(["active", "logoUrl", "name"]);
  });
});
