import { describe, expect, it } from "vitest";

import {
  candidateOption,
  driverChangeDetail,
  driverDisplayName,
  driverFlags,
  driverWarehouseLabel,
  transferTargets,
} from "./selectors";

import type { DriverChange } from "./types";

const change = (overrides: Partial<DriverChange>): DriverChange => ({
  changeId: "c1",
  kind: "UPDATED",
  warehouseId: "w2",
  warehouseCode: "HCM",
  licenseClass: "C",
  phone: "0901234567",
  status: "ACTIVE",
  ...overrides,
});

describe("nhãn hồ sơ tài xế", () => {
  it("tên: họ tên, thiếu thì tên đăng nhập", () => {
    expect(driverDisplayName({ fullName: "Nguyễn Văn A", username: "a" })).toBe("Nguyễn Văn A");
    expect(driverDisplayName({ fullName: " ", username: "a" })).toBe("a");
    expect(driverDisplayName({ fullName: null, username: "a" })).toBe("a");
  });

  it("kho: mã · tên, thiếu phần nào bỏ phần đó", () => {
    expect(driverWarehouseLabel({ warehouseCode: "HCM", warehouseName: "Kho HCM" })).toBe(
      "HCM · Kho HCM",
    );
    expect(driverWarehouseLabel({ warehouseCode: null, warehouseName: "Kho HCM" })).toBe("Kho HCM");
  });

  it("cờ lệch kho và tài khoản bị khoá", () => {
    expect(driverFlags({ warehouseMismatch: true, userActive: false })).toEqual({
      mismatch: true,
      userInactive: true,
    });
    expect(driverFlags({ warehouseMismatch: false, userActive: true })).toEqual({
      mismatch: false,
      userInactive: false,
    });
  });

  it("dòng chọn tài khoản: tên, dòng phụ là tên đăng nhập", () => {
    expect(candidateOption({ userId: "u1", username: "tx.hcm01", fullName: null })).toMatchObject({
      value: "u1",
      label: "tx.hcm01",
      detail: "tx.hcm01",
    });
  });
});

describe("driverChangeDetail — dòng nhật ký", () => {
  it("chuyển kho: từ kho → kho và lý do", () => {
    expect(
      driverChangeDetail(
        change({ kind: "TRANSFERRED", fromWarehouseCode: "BD", reason: "Điều động" }),
      ),
    ).toBe("Từ kho BD sang HCM · Lý do: Điều động");
  });

  it("Ngưng: hạng, điện thoại, kho, trạng thái tiếng Việt, lý do", () => {
    expect(driverChangeDetail(change({ kind: "STATUS", status: "INACTIVE", reason: "Nghỉ" }))).toBe(
      "Hạng C · 0901 234 567 · HCM · Ngừng làm · Lý do: Nghỉ",
    );
  });

  it("trạng thái lạ giữ nguyên chữ BE", () => {
    expect(driverChangeDetail(change({ status: "LEGACY", note: "ghi chú" }))).toBe(
      "Hạng C · 0901 234 567 · HCM · LEGACY · ghi chú",
    );
  });
});

describe("transferTargets — kho chuyển tới được (q5)", () => {
  const wh = (warehouseId: string, active = true) => ({
    warehouseId,
    code: warehouseId,
    name: warehouseId,
    active,
  });
  const active = [wh("w1"), wh("w2"), wh("w3")];

  it("chỉ kho đang hoạt động đã gán cho tài khoản, bỏ kho hiện tại", () => {
    const targets = transferTargets(
      { warehouseId: "w1", assignedWarehouseIds: ["w1", "w3", "w9"] },
      active,
    );
    expect(targets.map((w) => w.warehouseId)).toEqual(["w3"]);
  });

  it("chỉ được gán kho hiện tại (hoặc không kho nào) → rỗng", () => {
    expect(transferTargets({ warehouseId: "w1", assignedWarehouseIds: ["w1"] }, active)).toEqual(
      [],
    );
    expect(transferTargets({ warehouseId: "w1", assignedWarehouseIds: [] }, active)).toEqual([]);
  });
});
