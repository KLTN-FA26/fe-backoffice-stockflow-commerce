import { describe, expect, it } from "vitest";

import {
  COST_SHEET_PERMISSIONS,
  PRICING_REQUEST_PERMISSIONS,
  PRICING_ROUTE_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";

import { PRICING_REQUEST_TRANSITIONS, isTerminal, pricingRequestActions } from "../lifecycle";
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
);
const ACCOUNTANT = role(
  PRICING_REQUEST_PERMISSIONS.read,
  PRICING_ROUTE_PERMISSIONS.read,
  COST_SHEET_PERMISSIONS.create,
);
const MANAGER = role(PRICING_REQUEST_PERMISSIONS.read, PRICING_REQUEST_PERMISSIONS.create);

describe("vòng đời yêu cầu xin giá", () => {
  it("chỉ huỷ và thay thế là kết thúc; đã lập báo giá có thể quay về đã có giá", () => {
    expect(isTerminal("CANCELLED")).toBe(true);
    expect(isTerminal("SUPERSEDED")).toBe(true);
    expect(isTerminal("RETURNED")).toBe(false);
    expect(PRICING_REQUEST_TRANSITIONS.QUOTED).toContain("COSTED");
  });

  it("chờ xác nhận đáp ứng: Điều phối xác nhận / trả lại, Sale sửa / huỷ, Kế toán không làm gì", () => {
    const request = pricingRequest();
    expect(pricingRequestActions(request, COORDINATOR)).toEqual([
      "CONFIRM_FEASIBILITY",
      "RETURN_ROUTING",
    ]);
    expect(pricingRequestActions(request, SALES)).toEqual(["REVISE", "CANCEL"]);
    expect(pricingRequestActions(request, ACCOUNTANT)).toEqual([]);
  });

  it("chờ giá vốn: Kế toán nhập giá / trả lại; Điều phối không còn gì để sửa (không có phương án)", () => {
    const request = pricingRequest({ status: "AWAITING_COST" });
    expect(pricingRequestActions(request, ACCOUNTANT)).toEqual(["ENTER_COSTS", "RETURN_COSTING"]);
    expect(pricingRequestActions(request, COORDINATOR)).toEqual([]);
  });

  it("đã có giá: Sale lập báo giá; Điều phối và QLKD không có thao tác đổi phương án", () => {
    const request = pricingRequest({ status: "COSTED" });
    expect(pricingRequestActions(request, SALES)).toEqual(["DRAW_QUOTE", "REVISE", "CANCEL"]);
    expect(pricingRequestActions(request, COORDINATOR)).toEqual([]);
    expect(pricingRequestActions(request, MANAGER)).toEqual(["REVISE"]);
  });

  it("Kế toán không xác nhận đáp ứng dù BE có trả hành động (thiếu quyền UPDATE)", () => {
    expect(pricingRequestActions(pricingRequest(), ACCOUNTANT)).toEqual([]);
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
