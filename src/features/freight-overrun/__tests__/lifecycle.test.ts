/**
 * Vòng đời yêu cầu duyệt giá xe vượt ngân sách (QUYET-DINH VC-12; HOP-DONG-API §2.3, §3.4 F6–F8) và action-gating theo ba
 * bộ quyền: người duyệt (Quản lý kinh doanh), người duyệt tự gửi (bốn mắt), Điều phối (chỉ đọc).
 */
import { describe, expect, it } from "vitest";

import { FREIGHT_OVERRUN_PERMISSIONS } from "@/constants/permissions";
import { FREIGHT_OVERRUN_REVIEW_STATUSES } from "@/constants/statuses";

import { allowedFreightOverrunActions, FREIGHT_OVERRUN_TRANSITIONS } from "../lifecycle";
import { FREIGHT_OVERRUN_DEFAULT_FILTER, statusParam } from "../selectors";

import type { PermissionCode } from "@/lib/auth";

const canWith =
  (...codes: PermissionCode[]) =>
  (code: PermissionCode) =>
    codes.includes(code);

const APPROVER = canWith(FREIGHT_OVERRUN_PERMISSIONS.read, FREIGHT_OVERRUN_PERMISSIONS.approve);
const DISPATCHER = canWith(FREIGHT_OVERRUN_PERMISSIONS.read, "fulfillment-dispatch:UPDATE");

describe("FREIGHT_OVERRUN_TRANSITIONS (VC-12, ck_freight_overrun_review_status)", () => {
  it("mọi trạng thái của BE có mặt (kèm UNKNOWN cho mã lạ)", () => {
    expect(Object.keys(FREIGHT_OVERRUN_TRANSITIONS).sort()).toEqual(
      [...FREIGHT_OVERRUN_REVIEW_STATUSES, "UNKNOWN"].sort(),
    );
  });

  it("REQUESTED → APPROVED | REJECTED | WITHDRAWN", () => {
    expect(FREIGHT_OVERRUN_TRANSITIONS.REQUESTED).toEqual(["APPROVED", "REJECTED", "WITHDRAWN"]);
  });

  it.each(["APPROVED", "REJECTED", "WITHDRAWN", "UNKNOWN"] as const)(
    "%s là kết thúc — không chuyển tiếp nào",
    (status) => {
      expect(FREIGHT_OVERRUN_TRANSITIONS[status]).toEqual([]);
    },
  );
});

describe("allowedFreightOverrunActions — ba bộ quyền", () => {
  it("người duyệt (APPROVE), không phải người gửi → Duyệt + Từ chối", () => {
    expect(allowedFreightOverrunActions("REQUESTED", APPROVER, { requestedByMe: false })).toEqual([
      "approve",
      "reject",
    ]);
  });

  it("người duyệt tự gửi yêu cầu (bốn mắt, §8 O-11) → không nút nào", () => {
    expect(allowedFreightOverrunActions("REQUESTED", APPROVER, { requestedByMe: true })).toEqual(
      [],
    );
  });

  it("Điều phối (chỉ READ + đặt xe) → không duyệt được", () => {
    expect(allowedFreightOverrunActions("REQUESTED", DISPATCHER, { requestedByMe: false })).toEqual(
      [],
    );
  });

  it.each(["APPROVED", "REJECTED", "WITHDRAWN", "UNKNOWN"] as const)(
    "%s (kết thúc) → không render nút mutating nào, kể cả người duyệt",
    (status) => {
      expect(allowedFreightOverrunActions(status, APPROVER, { requestedByMe: false })).toEqual([]);
    },
  );
});

describe("bộ lọc trạng thái của hàng chờ", () => {
  it("mặc định REQUESTED — cùng tham số ô 'Việc của bạn' đếm; ALL không gửi status", () => {
    expect(FREIGHT_OVERRUN_DEFAULT_FILTER).toBe("REQUESTED");
    expect(statusParam("REQUESTED")).toBe("REQUESTED");
    expect(statusParam("ALL")).toBeUndefined();
  });
});
