import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";

import { HandoverWarningsNotice } from "./HandoverWarningsNotice";

import type { HandoverWarning } from "@/features/shipping/types";

const B = UI_LABELS.shipping.waybill.blocked;
let granted: string[] = [];

vi.mock("@/lib/auth/components/Can", () => ({
  useCan: (code: string) => granted.includes(code),
}));

beforeEach(() => {
  granted = [];
});

const unpaid: HandoverWarning = {
  orderId: "o-1",
  orderNumber: "SO-1",
  reasonCode: "ORDER_BALANCE_NOT_PAID",
  amountDue: 1_000_000,
  deliveryBatchSeq: 1,
};
const hold: HandoverWarning = {
  orderId: "o-2",
  orderNumber: "SO-2",
  reasonCode: "ORDER_INVALID_TRANSITION",
  deliveryBatchSeq: 1,
};
const load = { loadId: "l-1", code: "LD-1" };

describe("HandoverWarningsNotice — liên kết xử lý từng đơn (theo mã quyền)", () => {
  it("đủ quyền → mã đơn + liên kết tới đợt thanh toán của đơn chưa thu; đơn tạm giữ không có liên kết xử lý", () => {
    granted = [PAYMENT_INSTALLMENT_PERMISSIONS.read];
    render(<HandoverWarningsNotice warnings={[unpaid, hold]} load={load} />);
    expect(screen.getByRole("link", { name: "SO-1" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.orders.detail("o-1"),
    );
    expect(screen.getByRole("link", { name: B.linkCollectPayment })).toHaveAttribute(
      "href",
      PAYMENT_ROUTES.installments.ofOrder("o-1", { loadId: "l-1", loadCode: "LD-1" }),
    );
    expect(screen.getAllByRole("link", { name: B.linkCollectPayment })).toHaveLength(1);
  });

  it("thiếu quyền → chỉ còn liên kết mã đơn, lý do giữ nguyên chữ", () => {
    render(<HandoverWarningsNotice warnings={[unpaid, hold]} load={load} />);
    expect(screen.queryByRole("link", { name: B.linkCollectPayment })).not.toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(2);
  });
});
