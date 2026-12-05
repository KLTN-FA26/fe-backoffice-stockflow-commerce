import { describe, expect, it } from "vitest";

import { PRODUCT_PERMISSIONS, PRODUCT_STATUS } from "@/constants";

import { mediaCapabilities, productChangeGate } from "./product-capabilities";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { ProductStatus } from "./types";

const role = (...codes: PermissionCode[]) => {
  const granted = new Set(codes);
  return (code: PermissionCode) => granted.has(code);
};
/** Seed BE: ECOMMERCE_ADMIN sửa + duyệt sản phẩm (ảnh: UPDATE tải / xoá, APPROVE xuất bản / gỡ). */
const ECOMMERCE_ADMIN = role(
  PRODUCT_PERMISSIONS.read,
  PRODUCT_PERMISSIONS.update,
  PRODUCT_PERMISSIONS.approve,
);
/** Người soạn catalog: sửa nội dung, không duyệt. */
const CATALOG_EDITOR = role(PRODUCT_PERMISSIONS.read, PRODUCT_PERMISSIONS.update);
/** Người xuất bản: xuất bản, không sửa nội dung. */
const APPROVER = role(PRODUCT_PERMISSIONS.read, PRODUCT_PERMISSIONS.approve);
const VIEWER = role(PRODUCT_PERMISSIONS.read);

const media = (status: ProductStatus, can = ECOMMERCE_ADMIN, obsolete = false) =>
  mediaCapabilities(productChangeGate(status), can, obsolete);

describe("productChangeGate — BE Product.acceptsChanges (docs 01 §5.1, chốt lại 2026-12-04)", () => {
  it.each([
    [PRODUCT_STATUS.DRAFT, true, false],
    [PRODUCT_STATUS.PUBLISHED, true, true],
    [PRODUCT_STATUS.UNPUBLISHED, true, false],
    [PRODUCT_STATUS.DISCONTINUED, false, false],
    [PRODUCT_STATUS.UNKNOWN, false, false],
  ])("%s → acceptsChanges %s, published %s", (status, acceptsChanges, published) => {
    expect(productChangeGate(status)).toEqual({ acceptsChanges, published });
  });
});

describe("mediaCapabilities — tải / xuất bản / gỡ ảnh như BE", () => {
  it("Nháp / Đã xuất bản / Ngừng xuất bản + đủ quyền: tải, xuất bản, gỡ đều được", () => {
    for (const status of [
      PRODUCT_STATUS.DRAFT,
      PRODUCT_STATUS.PUBLISHED,
      PRODUCT_STATUS.UNPUBLISHED,
    ]) {
      expect(media(status)).toEqual({ upload: true, manage: true, publish: true, withdraw: true });
    }
  });

  it("Ngừng kinh doanh: không nhận thay đổi → không thao tác ảnh nào", () => {
    expect(media(PRODUCT_STATUS.DISCONTINUED)).toEqual({
      upload: false,
      manage: false,
      publish: false,
      withdraw: false,
    });
  });

  it("CATALOG_EDITOR (UPDATE, không APPROVE): chỉ tải, không xuất bản / gỡ", () => {
    expect(media(PRODUCT_STATUS.PUBLISHED, CATALOG_EDITOR)).toEqual({
      upload: true,
      manage: true,
      publish: false,
      withdraw: false,
    });
  });

  it("APPROVER (APPROVE, không UPDATE): xuất bản / gỡ, không tải", () => {
    expect(media(PRODUCT_STATUS.UNPUBLISHED, APPROVER)).toEqual({
      upload: false,
      manage: false,
      publish: true,
      withdraw: true,
    });
  });

  it("chỉ xem: không thao tác ảnh nào", () => {
    expect(media(PRODUCT_STATUS.PUBLISHED, VIEWER)).toEqual({
      upload: false,
      manage: false,
      publish: false,
      withdraw: false,
    });
  });

  // BE `ProductMediaService`: chỉ `upload` gọi `requireAcceptsImages` (chặn OBSOLETE); `delete` /
  // `describe` (đặt ảnh bìa) chỉ `requireChangeable`.
  it("biến thể ngừng dùng không nhận ảnh mới, vẫn xoá / đặt ảnh bìa / xuất bản / gỡ ảnh cũ", () => {
    expect(media(PRODUCT_STATUS.PUBLISHED, ECOMMERCE_ADMIN, true)).toEqual({
      upload: false,
      manage: true,
      publish: true,
      withdraw: true,
    });
  });
});
