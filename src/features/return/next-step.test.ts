import { describe, expect, it } from "vitest";

import { ADMIN_ROUTES, ORDER_PERMISSIONS, TOAST_MESSAGES } from "@/constants";
import { RETURN_ROUTES, RMA_PERMISSIONS } from "@/constants/returns";

import { confirmedReturnReceiptAction } from "./next-step";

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
  it("phiếu của lô hãng hoàn về → 'Giao hàng cần xử lý →' (bước 63-64: Sale quyết định trên ca), không nổi dòng", () => {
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
