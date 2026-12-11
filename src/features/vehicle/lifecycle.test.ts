import { describe, expect, it } from "vitest";

import { VEHICLE_PERMISSIONS, VEHICLE_STATUSES } from "@/constants";

import { VEHICLE_TRANSITIONS, vehicleActions } from "./lifecycle";

import type { PermissionCode } from "@/lib/auth";

/** Quyền mỗi vai trò theo seed BE V20270327000200 (chép quyền loại xe). */
const actor = (codes: readonly string[]) => ({
  can: (code: PermissionCode) => codes.includes(code),
});
const MANAGER = actor(Object.values(VEHICLE_PERMISSIONS));
const STAFF = actor([VEHICLE_PERMISSIONS.viewPage, VEHICLE_PERMISSIONS.read]);
const SALES = actor([]);

describe("VEHICLE_TRANSITIONS (docs 09 BR-48)", () => {
  it("mọi trạng thái có mặt và tới được hai trạng thái còn lại", () => {
    for (const status of VEHICLE_STATUSES) {
      expect([...VEHICLE_TRANSITIONS[status]].sort()).toEqual(
        VEHICLE_STATUSES.filter((s) => s !== status).sort(),
      );
    }
  });
});

describe("vehicleActions — action-gating theo quyền", () => {
  it("Quản lý kho: khai báo, sửa, chuyển kho, đổi trạng thái", () => {
    const a = vehicleActions({ status: "AVAILABLE" }, MANAGER);
    expect(a).toMatchObject({ create: true, edit: true, transfer: true });
    expect(a.statusTargets).toEqual(["MAINTENANCE", "INACTIVE"]);
  });

  it("Nhân viên kho (chỉ đọc): không nút thay đổi nào", () => {
    expect(vehicleActions({ status: "MAINTENANCE" }, STAFF)).toEqual({
      create: false,
      edit: false,
      transfer: false,
      statusTargets: [],
    });
  });

  it("Vai trò không có quyền xe (Sale): không gì cả", () => {
    expect(vehicleActions(null, SALES)).toEqual({
      create: false,
      edit: false,
      transfer: false,
      statusTargets: [],
    });
  });

  it("chưa chọn dòng: chỉ còn khai báo", () => {
    expect(vehicleActions(null, MANAGER)).toMatchObject({
      create: true,
      edit: false,
      transfer: false,
    });
  });
});
