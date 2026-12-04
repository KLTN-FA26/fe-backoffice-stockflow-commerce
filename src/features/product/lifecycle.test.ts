import { describe, expect, it } from "vitest";

import { PRODUCT_PERMISSIONS, PRODUCT_STATUS, PRODUCT_STATUSES } from "@/constants";

import {
  PRODUCT_TRANSITIONS,
  allowedProductActions,
  isProductTerminal,
  nextProductStatuses,
  productActionLabel,
} from "./lifecycle";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { ProductStatus } from "./types";

const role = (...codes: PermissionCode[]) => {
  const granted = new Set(codes);
  return (code: PermissionCode) => granted.has(code);
};
const { read, viewPage, create, update, approve } = PRODUCT_PERMISSIONS;
/** Seed BE V20270314000100: Quản lý kinh doanh, System Admin ghi sản phẩm; Nhân viên kinh doanh chỉ xem. */
const SALES_MANAGER = role(viewPage, read, create, update, approve, PRODUCT_PERMISSIONS.delete);
const SYSTEM_ADMIN = role(...Object.values(PRODUCT_PERMISSIONS));
const SALES_STAFF = role(viewPage, read);

const codes = (status: ProductStatus, can: (code: PermissionCode) => boolean) =>
  allowedProductActions(status, can).map((action) => action.code);

describe("PRODUCT_TRANSITIONS — docs 01 §5.1 (chốt lại 2026-12-04, vòng đời mới)", () => {
  it("bảng có đủ mọi trạng thái BE (trừ UNKNOWN)", () => {
    expect(Object.keys(PRODUCT_TRANSITIONS).sort()).toEqual(
      PRODUCT_STATUSES.filter((s) => s !== "UNKNOWN").sort(),
    );
  });

  it("Draft → Đã xuất bản | Ngừng kinh doanh", () => {
    expect(nextProductStatuses(PRODUCT_STATUS.DRAFT)).toEqual(["Published", "Discontinued"]);
  });

  it("Đã xuất bản ⇄ Ngừng xuất bản, cả hai → Ngừng kinh doanh", () => {
    expect(nextProductStatuses(PRODUCT_STATUS.PUBLISHED)).toEqual(["Unpublished", "Discontinued"]);
    expect(nextProductStatuses(PRODUCT_STATUS.UNPUBLISHED)).toEqual(["Published", "Discontinued"]);
  });

  it("Ngừng kinh doanh là terminal — không chuyển tiếp nào", () => {
    expect(PRODUCT_TRANSITIONS.Discontinued).toEqual([]);
    expect(isProductTerminal(PRODUCT_STATUS.DISCONTINUED)).toBe(true);
    expect(codes(PRODUCT_STATUS.DISCONTINUED, SYSTEM_ADMIN)).toEqual([]);
  });

  it("UNKNOWN (BE trả trạng thái lạ): không thao tác nào", () => {
    expect(nextProductStatuses(PRODUCT_STATUS.UNKNOWN)).toEqual([]);
    expect(codes(PRODUCT_STATUS.UNKNOWN, SYSTEM_ADMIN)).toEqual([]);
  });

  it("không còn gửi duyệt / duyệt / từ chối / tạm ngưng / tiếp tục", () => {
    const all = PRODUCT_STATUSES.flatMap((status) => codes(status, SYSTEM_ADMIN));
    for (const gone of ["submit", "approve", "reject", "suspend", "resume"]) {
      expect(all).not.toContain(gone);
    }
  });
});

describe("allowedProductActions — action-gating theo trạng thái × vai trò", () => {
  it.each([
    [PRODUCT_STATUS.DRAFT, ["publish", "discontinue", "delete"]],
    [PRODUCT_STATUS.PUBLISHED, ["unpublish", "discontinue"]],
    [PRODUCT_STATUS.UNPUBLISHED, ["publish", "discontinue"]],
    [PRODUCT_STATUS.DISCONTINUED, []],
  ] as const)("Quản lý kinh doanh, %s → %j", (status, expected) => {
    expect(codes(status, SALES_MANAGER)).toEqual(expected);
  });

  it("System Admin có cùng thao tác như Quản lý kinh doanh", () => {
    for (const status of PRODUCT_STATUSES) {
      expect(codes(status, SYSTEM_ADMIN)).toEqual(codes(status, SALES_MANAGER));
    }
  });

  it("Nhân viên kinh doanh (chỉ READ): không nút nào ở mọi trạng thái", () => {
    for (const status of PRODUCT_STATUSES) expect(codes(status, SALES_STAFF)).toEqual([]);
  });

  it("chỉ UPDATE (không APPROVE) thì không xuất bản / ngừng xuất bản / ngừng kinh doanh được", () => {
    expect(codes(PRODUCT_STATUS.DRAFT, role(read, update))).toEqual([]);
  });

  it("BR-02: chỉ Nháp mới xoá được — cần quyền DELETE riêng", () => {
    expect(codes(PRODUCT_STATUS.DRAFT, role(read, approve))).toEqual(["publish", "discontinue"]);
    expect(codes(PRODUCT_STATUS.UNPUBLISHED, SYSTEM_ADMIN)).not.toContain("delete");
  });

  it("nút xuất bản ghi 'Xuất bản lại' khi sản phẩm đang Ngừng xuất bản", () => {
    const [publish] = allowedProductActions(PRODUCT_STATUS.UNPUBLISHED, SALES_MANAGER);
    expect(publish && productActionLabel(publish, PRODUCT_STATUS.UNPUBLISHED)).toBe("Xuất bản lại");
    const [first] = allowedProductActions(PRODUCT_STATUS.DRAFT, SALES_MANAGER);
    expect(first && productActionLabel(first, PRODUCT_STATUS.DRAFT)).toBe("Xuất bản");
  });

  it("ngừng kinh doanh và xoá là việc nguy hiểm (vào menu ⋯)", () => {
    const destructive = allowedProductActions(PRODUCT_STATUS.DRAFT, SALES_MANAGER)
      .filter((action) => action.destructive)
      .map((action) => action.code);
    expect(destructive).toEqual(["discontinue", "delete"]);
  });
});
