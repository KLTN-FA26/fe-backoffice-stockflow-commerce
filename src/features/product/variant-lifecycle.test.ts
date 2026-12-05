import { describe, expect, it } from "vitest";

import { PRODUCT_PERMISSIONS, VARIANT_PERMISSIONS, VARIANT_STATUSES } from "@/constants";

import {
  VARIANT_TRANSITIONS,
  allowedVariantActions,
  countVariantsByStatus,
} from "./variant-lifecycle";

import type { PermissionCode } from "@/lib/auth";
import type { Variant } from "./variant-schemas";

const role =
  (...codes: PermissionCode[]) =>
  (code: PermissionCode) =>
    codes.includes(code);
/** Quản lý kinh doanh / System Admin: xuất bản (product APPROVE) + ngừng dùng (variant APPROVE). */
const MANAGER = role(
  PRODUCT_PERMISSIONS.read,
  PRODUCT_PERMISSIONS.approve,
  VARIANT_PERMISSIONS.read,
  VARIANT_PERMISSIONS.update,
  VARIANT_PERMISSIONS.approve,
);
/** Nhân viên kinh doanh: chỉ xem (seed BE V20270314000100). */
const SALES_STAFF = role(PRODUCT_PERMISSIONS.read, VARIANT_PERMISSIONS.read);

type Facts = Pick<Variant, "status" | "defaultVariant" | "unpublishedCause">;
const variant = (status: Variant["status"], over: Partial<Facts> = {}): Facts => ({
  status,
  defaultVariant: false,
  unpublishedCause: status === "UNPUBLISHED" ? "OWN" : null,
  ...over,
});
const codes = (v: Facts, can = MANAGER, productPublished = true, acceptsChanges = true) =>
  allowedVariantActions(v, can, productPublished, acceptsChanges).map((a) => a.code);

describe("VARIANT_TRANSITIONS — docs 01 §5.1 (chốt lại 2026-12-04, vòng đời mới)", () => {
  it("có đủ mọi trạng thái", () => {
    expect(Object.keys(VARIANT_TRANSITIONS).sort()).toEqual([...VARIANT_STATUSES].sort());
  });

  it("DRAFT → PUBLISHED | OBSOLETE; PUBLISHED ⇄ UNPUBLISHED; OBSOLETE là terminal", () => {
    expect(VARIANT_TRANSITIONS.DRAFT).toEqual(["PUBLISHED", "OBSOLETE"]);
    expect(VARIANT_TRANSITIONS.PUBLISHED).toEqual(["UNPUBLISHED", "OBSOLETE"]);
    expect(VARIANT_TRANSITIONS.UNPUBLISHED).toEqual(["PUBLISHED", "OBSOLETE"]);
    expect(VARIANT_TRANSITIONS.OBSOLETE).toEqual([]);
  });
});

describe("allowedVariantActions", () => {
  it("DRAFT / UNPUBLISHED → xuất bản + ngừng dùng; PUBLISHED → ngừng xuất bản + ngừng dùng", () => {
    expect(codes(variant("DRAFT"))).toEqual(["publish", "obsolete"]);
    expect(codes(variant("UNPUBLISHED"))).toEqual(["publish", "obsolete"]);
    expect(codes(variant("PUBLISHED"))).toEqual(["unpublish", "obsolete"]);
  });

  it("OBSOLETE: không thao tác nào", () => {
    expect(codes(variant("OBSOLETE"))).toEqual([]);
  });

  it("Nhân viên kinh doanh: không nút nào ở mọi trạng thái", () => {
    for (const status of VARIANT_STATUSES) expect(codes(variant(status), SALES_STAFF)).toEqual([]);
  });

  it("xuất bản / ngừng xuất bản là product-products:APPROVE; ngừng dùng là product-variants:APPROVE", () => {
    expect(codes(variant("PUBLISHED"), role(PRODUCT_PERMISSIONS.approve))).toEqual(["unpublish"]);
    expect(codes(variant("DRAFT"), role(VARIANT_PERMISSIONS.approve))).toEqual(["obsolete"]);
  });

  it("sản phẩm chưa xuất bản: 'Xuất bản' vẫn hiện nhưng khoá, kèm lý do", () => {
    const [publish] = allowedVariantActions(variant("DRAFT"), MANAGER, false);
    expect(publish?.code).toBe("publish");
    expect(publish?.disabledReason).toMatch(/Sản phẩm chưa xuất bản/);
    const [ready] = allowedVariantActions(variant("DRAFT"), MANAGER, true);
    expect(ready?.disabledReason).toBeUndefined();
  });

  it("quy cách mặc định không ngừng dùng riêng", () => {
    expect(codes(variant("PUBLISHED", { defaultVariant: true }))).toEqual(["unpublish"]);
  });

  it("sản phẩm ngừng kinh doanh (không nhận thay đổi): không nút nào", () => {
    expect(codes(variant("PUBLISHED"), MANAGER, false, false)).toEqual([]);
  });

  it("ngừng do sản phẩm: được ngừng xuất bản lần nữa để thành ngừng riêng (BE unpublishVariant)", () => {
    expect(codes(variant("UNPUBLISHED", { unpublishedCause: "PRODUCT" }))).toEqual([
      "publish",
      "unpublish",
      "obsolete",
    ]);
    expect(codes(variant("UNPUBLISHED", { unpublishedCause: "OWN" }))).not.toContain("unpublish");
  });
});

describe("countVariantsByStatus", () => {
  it("đếm theo bốn trạng thái mới", () => {
    const rows = (["DRAFT", "PUBLISHED", "PUBLISHED", "UNPUBLISHED"] as const).map(
      (status) => ({ status }) as Variant,
    );
    expect(countVariantsByStatus(rows)).toEqual({
      DRAFT: 1,
      PUBLISHED: 2,
      UNPUBLISHED: 1,
      OBSOLETE: 0,
    });
  });
});
