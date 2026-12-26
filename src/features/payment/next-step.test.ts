import { describe, expect, it } from "vitest";

import { PAYMENT_REFUND_PERMISSIONS, TOAST_MESSAGES } from "@/constants";
import { PAYMENT_ROUTES } from "@/constants/payment";

import { recordedRefundAction } from "./next-step";

describe("recordedRefundAction — đã ghi nhận hoàn tiền → 'Danh sách hoàn tiền →'", () => {
  it("xem được hoàn tiền → nút tới danh sách, nổi đơn vừa ghi", () => {
    const can = (code: string) => code === PAYMENT_REFUND_PERMISSIONS.viewPage;
    expect(recordedRefundAction({ orderId: "o-1" }, can)).toEqual({
      label: TOAST_MESSAGES.nextStep.openRefundList,
      href: `${PAYMENT_ROUTES.refunds.list}?highlight=o-1`,
    });
  });
  it("không có quyền → không nút", () => {
    expect(recordedRefundAction({ orderId: "o-1" }, () => false)).toBeUndefined();
  });
});
