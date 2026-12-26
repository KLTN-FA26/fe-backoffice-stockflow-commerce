import { describe, expect, it } from "vitest";

import { ADMIN_ROUTES, ORDER_PERMISSIONS, TOAST_MESSAGES } from "@/constants";
import { RETURN_ROUTES, RMA_PERMISSIONS } from "@/constants/returns";

import { approvedSettlementAction, confirmedReturnReceiptAction } from "./next-step";

const canRma = (code: string) => code === RMA_PERMISSIONS.viewPage;
const canOrders = (code: string) => code === ORDER_PERMISSIONS.read;

describe("confirmedReturnReceiptAction — phiếu nhập hàng hoàn xác nhận xong (docs 17 §4.10, §4.15)", () => {
  it("phiếu của yêu cầu trả hàng → 'Trả hàng →', nổi yêu cầu đó (bước 40: hoàn tiền xử lý trên yêu cầu)", () => {
    expect(
      confirmedReturnReceiptAction({ returnRequestId: "ret-1", shipmentId: null }, canRma),
    ).toEqual({
      label: TOAST_MESSAGES.nextStep.openReturns,
      href: `${RETURN_ROUTES.list}?highlight=ret-1`,
    });
  });
  it("phiếu của lô hãng hoàn về → 'Ca giao thất bại →' (bước 63-64: Sale quyết định trên ca), không nổi dòng", () => {
    expect(
      confirmedReturnReceiptAction({ returnRequestId: null, shipmentId: "s-1" }, canOrders),
    ).toEqual({
      label: TOAST_MESSAGES.nextStep.openDeliveryFailures,
      href: ADMIN_ROUTES.orders.deliveryFailures,
    });
  });
  it("không vào được trang đích → không nút", () => {
    expect(
      confirmedReturnReceiptAction({ returnRequestId: "ret-1", shipmentId: null }, canOrders),
    ).toBeUndefined();
    expect(
      confirmedReturnReceiptAction({ returnRequestId: null, shipmentId: "s-1" }, canRma),
    ).toBeUndefined();
    expect(
      confirmedReturnReceiptAction({ returnRequestId: null, shipmentId: null }, () => true),
    ).toBeUndefined();
  });
});

describe("approvedSettlementAction — Kế toán duyệt hoàn tiền xong (docs 17 §4.10 bước 40)", () => {
  const settled = (refundedAmount: number | null) => ({
    orderId: "ord-1",
    resolution: { settlementAmount: 500_000, offsetAmount: 0, refundedAmount },
  });

  it("còn tiền phải chuyển trả → nút mở màn hoàn tiền của đơn", () => {
    expect(approvedSettlementAction(settled(500_000), () => true)).toEqual({
      label: "Hoàn tiền →",
      href: "/admin/payment/refunds/ord-1",
    });
  });

  it("cấn trừ hết, 0 đồng hoặc không mở được màn hoàn tiền → toast thường", () => {
    expect(approvedSettlementAction(settled(0), () => true)).toBeUndefined();
    expect(approvedSettlementAction(settled(null), () => true)).toBeUndefined();
    expect(approvedSettlementAction(settled(500_000), () => false)).toBeUndefined();
  });
});
