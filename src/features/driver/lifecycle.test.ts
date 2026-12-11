import { describe, expect, it } from "vitest";

import { DRIVER_PERMISSIONS, DRIVER_STATUSES } from "@/constants";

import { DRIVER_TRANSITIONS, driverActions, statusNeedsReason } from "./lifecycle";

import type { PermissionCode } from "@/lib/auth";

/** Quyền theo mã (không theo tên vai trò): seed BE cấp `fulfillment-drivers:*` cho vai trò giữ `fulfillment-vehicles:*`. */
const actor = (codes: readonly string[]) => ({
  can: (code: PermissionCode) => codes.includes(code),
});
const MANAGER = actor(Object.values(DRIVER_PERMISSIONS));
const READER = actor([DRIVER_PERMISSIONS.viewPage, DRIVER_PERMISSIONS.read]);
const DRIVER_ROLE = actor([]);

describe("DRIVER_TRANSITIONS (docs 09 §3, BR-48)", () => {
  it("mọi trạng thái có mặt và chỉ tới trạng thái còn lại", () => {
    for (const status of DRIVER_STATUSES) {
      expect(DRIVER_TRANSITIONS[status]).toEqual(DRIVER_STATUSES.filter((s) => s !== status));
    }
  });

  it("Ngưng cần lý do, cho làm lại thì không", () => {
    expect(statusNeedsReason("INACTIVE")).toBe(true);
    expect(statusNeedsReason("ACTIVE")).toBe(false);
  });
});

describe("driverActions — action-gating theo quyền", () => {
  it("có UPDATE (Quản lý kho / System Admin): gắn hồ sơ, sửa, chuyển kho, Ngưng", () => {
    const a = driverActions({ status: "ACTIVE" }, MANAGER);
    expect(a).toMatchObject({ create: true, edit: true, transfer: true });
    expect(a.statusTargets).toEqual(["INACTIVE"]);
  });

  it("hồ sơ đang Ngưng: chỉ còn cho làm lại", () => {
    expect(driverActions({ status: "INACTIVE" }, MANAGER).statusTargets).toEqual(["ACTIVE"]);
  });

  it("chỉ đọc: không nút thay đổi nào", () => {
    expect(driverActions({ status: "ACTIVE" }, READER)).toEqual({
      create: false,
      edit: false,
      transfer: false,
      statusTargets: [],
    });
  });

  it("vai trò Tài xế (chưa có quyền nào ở Phần 1): không gì cả", () => {
    expect(driverActions(null, DRIVER_ROLE)).toEqual({
      create: false,
      edit: false,
      transfer: false,
      statusTargets: [],
    });
  });

  it("chưa chọn dòng: chỉ còn gắn hồ sơ", () => {
    expect(driverActions(null, MANAGER)).toMatchObject({
      create: true,
      edit: false,
      transfer: false,
    });
  });
});
