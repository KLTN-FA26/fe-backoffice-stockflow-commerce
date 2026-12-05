import { describe, expect, it } from "vitest";

import {
  ADMIN_ROUTES,
  ORDER_PERMISSIONS,
  PAYMENT_REFUND_PERMISSIONS,
  TOAST_MESSAGES,
} from "@/constants";
import { PAYMENT_ROUTES } from "@/constants/payment";

import { redeliveryAction, terminationAction } from "./delivery-failure-next-step";

const canRefunds = (code: string) => code === PAYMENT_REFUND_PERMISSIONS.viewPage;
const canRelease = (code: string) => code === ORDER_PERMISSIONS.release;

describe("terminationAction — chấm dứt → 'Tiến độ hoàn tiền →' (docs 17 §4.15 bước 64)", () => {
  it("có căn cứ + xem được hoàn tiền → nút tới danh sách hoàn tiền, nổi đơn đó", () => {
    expect(terminationAction([{ orderId: "o-1" }], true, canRefunds)).toEqual({
      label: TOAST_MESSAGES.nextStep.openRefunds,
      href: `${PAYMENT_ROUTES.refunds.list}?highlight=o-1`,
    });
  });
  it("'Đóng bản ghi' của bản ghi lạc (không căn cứ, không tiền) → không nút", () => {
    expect(terminationAction([{ orderId: "o-1" }], false, canRefunds)).toBeUndefined();
  });
  it("không có quyền vào màn hoàn tiền, hoặc không có ca nào → không nút", () => {
    expect(terminationAction([{ orderId: "o-1" }], true, () => false)).toBeUndefined();
    expect(terminationAction([], true, canRefunds)).toBeUndefined();
  });
});

describe("redeliveryAction — giao lại → đợt chờ xuất kho (docs 17 §4.15 bước 65)", () => {
  it("người release được → nút tới danh sách đợt chờ xuất kho, nổi đợt 'đơn:đợt' của ca", () => {
    expect(redeliveryAction({ orderId: "o-1", deliveryBatchId: "b-1" }, canRelease)).toEqual({
      label: TOAST_MESSAGES.nextStep.openReleasableBatches,
      href: `${ADMIN_ROUTES.orders.releasableBatches}?highlight=${encodeURIComponent("o-1:b-1")}`,
    });
  });
  it("ca không gắn đợt → khoá dòng 'đơn:order' như danh sách", () => {
    expect(redeliveryAction({ orderId: "o-1", deliveryBatchId: null }, canRelease)?.href).toContain(
      encodeURIComponent("o-1:order"),
    );
  });
  it("không có quyền release → không nút", () => {
    expect(
      redeliveryAction({ orderId: "o-1", deliveryBatchId: "b-1" }, () => false),
    ).toBeUndefined();
  });
});
