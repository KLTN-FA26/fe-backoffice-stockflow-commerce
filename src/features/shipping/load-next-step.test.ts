import { describe, expect, it } from "vitest";

import {
  FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS as OUTCOME,
  FULFILLMENT_DISPATCH_PERMISSIONS as DISPATCH,
  FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS as MILESTONE,
  SHIPMENT_PERMISSIONS,
  UI_LABELS,
} from "@/constants";

import {
  bookedComplete,
  dispatchedLoad,
  documentPack,
  ftlLoad,
  loadingFtl,
  packPrintedLoad,
  plannedLoad,
} from "./__fixtures__/ftl-load";
import { loadShipment, parcel } from "./__fixtures__/load";
import { allowedLoadActions } from "./lifecycle";
import { loadNextStep } from "./load-next-step";

import type { Load } from "./types";

const N = UI_LABELS.shipping.pack.nextStep;
const M = UI_LABELS.shipping.pack.missing;
const READ = [SHIPMENT_PERMISSIONS.viewPage, SHIPMENT_PERMISSIONS.read];
const STAFF = [...READ, DISPATCH.update];
const MANAGER = [...STAFF, MILESTONE.update];
const COORDINATOR = [...READ, ...Object.values(OUTCOME)];
const stepOf = (load: Load, permissions: readonly string[]) =>
  loadNextStep(load, allowedLoadActions(load, { can: (code) => permissions.includes(code) }));
const handedOver = (patch: Partial<Load> = {}) =>
  dispatchedLoad({
    shipments: [loadShipment("SO-1-S1", [parcel("PKG-SO-1-1", false)], { status: "HANDED_OVER" })],
    ...patch,
  });
const inTransit = [{ milestone: "IN_TRANSIT" as const, reportedAt: "2026-10-21T06:00:00Z" }];

describe("loadNextStep — việc tiếp theo của chuyến, từng trạng thái", () => {
  it("Chưa đặt xe: Nhân viên điều phối đặt xe với hãng, nút 'Ghi nhận đặt xe'", () => {
    expect(stepOf(plannedLoad(), STAFF)).toEqual({
      actor: "coordinator",
      text: N.planned.text,
      action: { kind: "dialog", dialog: "book", label: N.planned.button },
    });
  });

  it("Chưa đặt xe, người xem không có quyền → chỉ thấy đang chờ ai, không nút", () => {
    expect(stepOf(plannedLoad(), READ)).toMatchObject({ actor: "coordinator", action: null });
  });

  it("Đã đặt xe thiếu mã vận đơn → câu nêu đúng thứ thiếu, nút nhảy tới 'Nhập mã vận đơn'", () => {
    const step = stepOf(ftlLoad(), STAFF);
    // ftlLoad: có tài xế + biển số, thiếu mã vận đơn
    expect(step).toEqual({
      actor: "warehouse",
      text: M.waybill,
      action: { kind: "dialog", dialog: "waybill", label: N.enterWaybill },
    });
  });

  it("Thiếu nhiều thứ: câu nêu đủ, nút là việc đầu tiên làm được (tài xế trước)", () => {
    const step = stepOf(ftlLoad({ driverName: undefined, vehiclePlate: undefined }), STAFF);
    expect(step?.text).toBe(`${M.driver}, ${M.plate}, ${M.waybill}`);
    expect(step?.action).toEqual({ kind: "dialog", dialog: "driver", label: N.enterDriver });
  });

  it("Thiếu biển số: nút mở hộp thoại đặt xe (nơi nhập biển số)", () => {
    expect(stepOf(ftlLoad({ vehiclePlate: undefined, waybillNo: "W-1" }), STAFF)?.action).toEqual({
      kind: "dialog",
      dialog: "book",
      label: N.enterPlate,
    });
  });

  it("Thiếu mà người xem không sửa được → không nút", () => {
    expect(stepOf(ftlLoad(), READ)).toMatchObject({
      actor: "warehouse",
      text: M.waybill,
      action: null,
    });
  });

  it("Đủ thông tin, chưa in bộ → 'In bộ chứng từ'", () => {
    expect(stepOf(bookedComplete(), STAFF)).toEqual({
      actor: "warehouse",
      text: N.printPack.text,
      action: { kind: "print-pack", label: N.printPack.button },
    });
  });

  it("Bộ đã in mà chuyến đổi → 'Chuyến đã đổi — in lại', nút In bộ chứng từ", () => {
    const step = stepOf(packPrintedLoad({ documentPack: documentPack({ current: false }) }), STAFF);
    expect(step?.text).toBe("Chuyến đã đổi — in lại");
    expect(step?.action).toEqual({ kind: "print-pack", label: N.reprintPack.button });
  });

  it("Bộ đã in còn khớp → nút 'Xác nhận bàn giao' (mở hộp thoại tick)", () => {
    expect(stepOf(packPrintedLoad(), STAFF)?.action).toEqual({
      kind: "dialog",
      dialog: "handover",
      label: N.confirm.button,
      disabledReason: undefined,
    });
  });

  it("Bộ đã in nhưng có đơn chưa được phép đi → nút xác nhận khoá, kèm lý do", () => {
    const step = stepOf(
      packPrintedLoad({
        handoverWarnings: [
          { orderId: "o-2", orderNumber: "SO-2", reasonCode: "ORDER_BALANCE_NOT_PAID" },
        ],
      }),
      STAFF,
    );
    expect(step?.action).toMatchObject({ kind: "dialog", dialog: "handover" });
    expect(step?.action && "disabledReason" in step.action && step.action.disabledReason).toBe(
      UI_LABELS.shipping.load.disabledReason.ordersBlocked,
    );
  });

  it("Bộ đã in, người xem chỉ có quyền xem → không nút", () => {
    expect(stepOf(packPrintedLoad(), READ)).toMatchObject({ action: null });
  });

  it("Chuyến cũ còn LOADING đi cùng đường in bộ → xác nhận", () => {
    expect(stepOf(loadingFtl({ waybillNo: "W-1" }), STAFF)?.action).toMatchObject({
      kind: "print-pack",
    });
    expect(
      stepOf(loadingFtl({ waybillNo: "W-1", documentPack: documentPack() }), STAFF)?.action,
    ).toMatchObject({ kind: "dialog", dialog: "handover" });
  });

  it("Đã bàn giao, chưa có mốc → Quản lý kho ghi mốc hành trình; không có quyền thì không nút", () => {
    expect(stepOf(handedOver(), MANAGER)).toEqual({
      actor: "manager",
      text: N.milestone.text,
      action: { kind: "dialog", dialog: "milestone", label: N.milestone.button },
    });
    expect(stepOf(handedOver(), STAFF)).toMatchObject({ actor: "manager", action: null });
  });

  it("Đang giao (đã ghi mốc 'đang giao') → 'Ghi kết quả giao' dẫn tới lô chờ kết quả, theo quyền", () => {
    const load = handedOver({ trackingMilestones: inTransit });
    expect(stepOf(load, COORDINATOR)).toEqual({
      actor: "coordinator",
      text: N.outcome.text,
      action: { kind: "link", href: "/admin/shipments/shp-SO-1-S1", label: N.outcome.button },
    });
    expect(stepOf(load, STAFF)).toMatchObject({ action: null });
  });

  it("Ghi kết quả giao cần cả UPDATE và APPROVE", () => {
    const load = handedOver({ trackingMilestones: inTransit });
    expect(stepOf(load, [...READ, OUTCOME.update])).toMatchObject({ action: null });
  });

  it("Xong (mọi lô có kết quả cuối) hoặc đã huỷ → không có dải", () => {
    const done = dispatchedLoad({
      shipments: [loadShipment("SO-1-S1", [parcel("PKG-SO-1-1", false)], { status: "DELIVERED" })],
    });
    expect(stepOf(done, MANAGER)).toBeNull();
    expect(stepOf(ftlLoad({ status: "CANCELLED" }), MANAGER)).toBeNull();
  });
});
