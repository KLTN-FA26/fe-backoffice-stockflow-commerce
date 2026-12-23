import { describe, expect, it } from "vitest";

import { apiError } from "@/test/api-screen";

import { plateSetErrorMessage } from "../errors";
import {
  canCorrectCost,
  displayStatusOf,
  fullSetCausesOf,
  plateSetActionsOf,
  remakeCausesOf,
} from "../lifecycle";
import { plateSet } from "./fixtures";

const retired = (kind: "WORN" | "DAMAGED_OR_LOST_BY_WORKSHOP" | "OTHER" | "REPLACED") =>
  plateSet({ status: "RETIRED", retired: { kind, reason: "x", at: "2026-12-01T00:00:00Z" } });

/** Điều phối thao tác khuôn; Sale Manager giữ giá; không ai có cả hai ngoài Quản trị. */
const NONE = { update: false, price: false };
const COORDINATOR = { update: true, price: false };
const PRICES = { update: false, price: true };
const ADMIN = { update: true, price: true };

describe("trạng thái hiển thị", () => {
  it("đang dùng quá ngày giữ là Hết hạn; còn lại theo status", () => {
    expect(displayStatusOf(plateSet({ expired: true }))).toBe("EXPIRED");
    expect(displayStatusOf(plateSet())).toBe("IN_USE");
    expect(displayStatusOf(plateSet({ status: "RETIRED", expired: true }))).toBe("RETIRED");
  });
});

describe("thao tác theo trạng thái (BE PlateSet / PlateSetService)", () => {
  it("không có quyền sửa → không thao tác nào", () => {
    expect(plateSetActionsOf(plateSet(), NONE)).toEqual([]);
  });

  it("đang dùng, còn hạn: gia hạn, chuyển nơi giữ, ngưng dùng — không làm lại, không sửa chi phí", () => {
    expect(plateSetActionsOf(plateSet(), ADMIN)).toEqual(["extend", "transfer", "retire"]);
  });

  it("đang dùng, hết hạn: thêm làm lại vì hết hạn", () => {
    expect(plateSetActionsOf(plateSet({ expired: true }), ADMIN)).toEqual([
      "extend",
      "remake",
      "transfer",
      "retire",
    ]);
    expect(remakeCausesOf(plateSet({ expired: true }))).toEqual(["REMAKE_EXPIRED"]);
  });

  it("chưa làm: sửa chi phí, ngưng dùng", () => {
    expect(plateSetActionsOf(plateSet({ status: "NOT_MADE" }), ADMIN)).toEqual(["cost", "retire"]);
  });

  it("làm mỗi lần in: không gia hạn / chuyển / làm lại; sửa chi phí khi đang dùng", () => {
    const perRun = plateSet({ plateReuse: "PER_RUN", expired: true });
    expect(plateSetActionsOf(perRun, ADMIN)).toEqual(["cost", "retire"]);
  });

  it("sửa chi phí là quyền giữ giá, các việc khác là của điều phối", () => {
    const notMade = plateSet({ status: "NOT_MADE" });
    expect(plateSetActionsOf(notMade, COORDINATOR)).toEqual(["retire"]);
    expect(plateSetActionsOf(notMade, PRICES)).toEqual(["cost"]);
    expect(plateSetActionsOf(plateSet(), PRICES)).toEqual([]);
  });

  it("nhập bù chưa có chi phí đang dùng: sửa chi phí được", () => {
    expect(canCorrectCost(plateSet({ cost: null }))).toBe(true);
    expect(canCorrectCost(plateSet())).toBe(false);
  });

  it("ngưng dùng: lý do làm lại theo loại ngưng; REPLACED thì không gì", () => {
    expect(remakeCausesOf(retired("WORN"))).toEqual(["REMAKE_WORN"]);
    expect(remakeCausesOf(retired("DAMAGED_OR_LOST_BY_WORKSHOP"))).toEqual(["REMAKE_WORKSHOP"]);
    expect(remakeCausesOf(retired("OTHER"))).toEqual(["REMAKE_WORN", "REMAKE_WORKSHOP"]);
    expect(plateSetActionsOf(retired("REPLACED"), ADMIN)).toEqual([]);
    expect(plateSetActionsOf(retired("WORN"), ADMIN)).toEqual(["remake"]);
  });

  it("làm đủ bộ chỉ khi BE nêu người trả (base.fullSetCauses)", () => {
    const partial = plateSet({
      cause: "PARTIAL",
      base: {
        setId: "base",
        cause: "NEW_DESIGN",
        status: "RETIRED",
        expired: false,
        retiredKind: "OTHER",
        missing: true,
        fullSetCauses: ["REMAKE_WORN", "REMAKE_WORKSHOP"],
      },
    });
    expect(fullSetCausesOf(partial)).toEqual(["REMAKE_WORN", "REMAKE_WORKSHOP"]);
    expect(plateSetActionsOf(partial, ADMIN)).toContain("fullSet");
    expect(fullSetCausesOf(plateSet())).toEqual([]);
  });
});

describe("lỗi BE → câu tiếng Việt", () => {
  it("PLATE_SET_STATE_INVALID theo details.reason, chuyển trùng nhà in theo clashPlateSetId", () => {
    const reason = apiError(409, "PLATE_SET_STATE_INVALID", undefined, "x", {
      reason: "NO_QUOTE_BEFORE_EXPIRY",
    });
    expect(plateSetErrorMessage(reason)).toMatch(/trước ngày hết hạn khuôn/);
    const clash = apiError(409, "PLATE_SET_STATE_INVALID", undefined, "x", {
      clashPlateSetId: "s",
    });
    expect(plateSetErrorMessage(clash)).toMatch(/đã giữ một bộ khuôn/);
    const bare = apiError(409, "PLATE_SET_STATE_INVALID");
    expect(plateSetErrorMessage(bare)).toMatch(/Dữ liệu đã được tải lại/);
    expect(plateSetErrorMessage(apiError(409, "OPTIMISTIC_LOCK"))).toMatch(/người khác thay đổi/);
  });
});
