import { describe, expect, it } from "vitest";

import {
  COST_SHEET_PERMISSIONS,
  PRICING_REQUEST_PERMISSIONS,
  PRICING_ROUTE_PERMISSIONS,
  QUOTE_PERMISSIONS,
  ROUTE_CHANGE_PERMISSIONS,
} from "@/constants";

import {
  PRICING_REQUEST_TRANSITIONS,
  isTerminal,
  pricingRequestActions,
  routeChangeActions,
} from "../lifecycle";
import { pricingRequest } from "./fixtures";

import type { PermissionCode } from "@/lib/auth";

const role =
  (...codes: PermissionCode[]) =>
  (code: PermissionCode) =>
    codes.includes(code);
const SALES = role(
  PRICING_REQUEST_PERMISSIONS.read,
  PRICING_REQUEST_PERMISSIONS.create,
  PRICING_REQUEST_PERMISSIONS.update,
  QUOTE_PERMISSIONS.create,
);
const COORDINATOR = role(
  PRICING_REQUEST_PERMISSIONS.read,
  PRICING_ROUTE_PERMISSIONS.read,
  PRICING_ROUTE_PERMISSIONS.update,
  ROUTE_CHANGE_PERMISSIONS.create,
);
const ACCOUNTANT = role(
  PRICING_REQUEST_PERMISSIONS.read,
  COST_SHEET_PERMISSIONS.create,
  ROUTE_CHANGE_PERMISSIONS.update,
);
const MANAGER = role(PRICING_REQUEST_PERMISSIONS.read, ROUTE_CHANGE_PERMISSIONS.approve);

describe("vòng đời yêu cầu xin giá", () => {
  it("chỉ huỷ và thay thế là kết thúc; đã lập báo giá có thể quay về đã có giá", () => {
    expect(isTerminal("CANCELLED")).toBe(true);
    expect(isTerminal("SUPERSEDED")).toBe(true);
    expect(isTerminal("RETURNED")).toBe(false);
    expect(PRICING_REQUEST_TRANSITIONS.QUOTED).toContain("COSTED");
  });

  it("chờ chọn xưởng: Điều phối khoá / trả lại, Sale sửa / huỷ, Kế toán không làm gì", () => {
    const request = pricingRequest();
    expect(pricingRequestActions(request, COORDINATOR)).toEqual(["LOCK_ROUTE", "RETURN_ROUTING"]);
    expect(pricingRequestActions(request, SALES)).toEqual(["REVISE", "CANCEL"]);
    expect(pricingRequestActions(request, ACCOUNTANT)).toEqual([]);
  });

  it("chờ giá vốn: Kế toán nhập giá / trả lại, Điều phối sửa phương án", () => {
    const request = pricingRequest({ status: "AWAITING_COST" });
    expect(pricingRequestActions(request, ACCOUNTANT)).toEqual(["ENTER_COSTS", "RETURN_COSTING"]);
    expect(pricingRequestActions(request, COORDINATOR)).toEqual(["CORRECT_ROUTE"]);
  });

  it("đã có giá: Sale lập báo giá; Điều phối xin đổi phương án khi chưa có yêu cầu đổi mở", () => {
    const request = pricingRequest({ status: "COSTED" });
    expect(pricingRequestActions(request, SALES)).toEqual(["DRAW_QUOTE", "REVISE", "CANCEL"]);
    expect(pricingRequestActions(request, COORDINATOR)).toEqual(["ASK_ROUTE_CHANGE"]);
    const open = pricingRequest({
      status: "COSTED",
      openRouteChange: { id: "rc", status: "REQUESTED", requestedAt: "2026-12-18T02:00:00Z" },
    });
    expect(pricingRequestActions(open, COORDINATOR)).toEqual([]);
  });

  it("đã lập báo giá: chỉ gửi lại bản sửa khi báo giá còn nháp; BE không cho thì không hiện", () => {
    const quote = { id: "q", quoteNumber: "BG-1", status: "SENT", version: 1 };
    expect(pricingRequestActions(pricingRequest({ status: "QUOTED", quote }), SALES)).toEqual([]);
    const draft = { ...quote, status: "DRAFT" };
    expect(
      pricingRequestActions(pricingRequest({ status: "QUOTED", quote: draft }), SALES),
    ).toEqual(["REVISE"]);
    expect(pricingRequestActions(pricingRequest({ actions: [] }), COORDINATOR)).toEqual([]);
  });
});

describe("đổi phương án", () => {
  const change = {
    status: "AWAITING_APPROVAL" as const,
    requestedBy: { id: "pc", name: "PC" },
    costedBy: { id: "acc", name: "ACC" },
  };

  it("QLKD duyệt / từ chối; người xin hay người tính giá không tự duyệt", () => {
    expect(routeChangeActions(change, MANAGER, "sm", "x").map((a) => [a.id, a.enabled])).toEqual([
      ["approve", true],
      ["reject", true],
    ]);
    const same = routeChangeActions(
      change,
      role(ROUTE_CHANGE_PERMISSIONS.approve),
      "acc",
      "tự duyệt",
    );
    expect(same.every((action) => !action.enabled && action.hint === "tự duyệt")).toBe(true);
  });

  it("Kế toán tính giá khi chờ tính; Điều phối rút khi còn mở", () => {
    const requested = { ...change, status: "REQUESTED" as const, costedBy: null };
    expect(routeChangeActions(requested, ACCOUNTANT, "acc", "x").map((a) => a.id)).toEqual([
      "cost",
    ]);
    expect(routeChangeActions(requested, COORDINATOR, "pc", "x").map((a) => a.id)).toEqual([
      "withdraw",
    ]);
    expect(routeChangeActions({ ...change, status: "APPLIED" }, COORDINATOR, "pc", "x")).toEqual(
      [],
    );
  });
});
