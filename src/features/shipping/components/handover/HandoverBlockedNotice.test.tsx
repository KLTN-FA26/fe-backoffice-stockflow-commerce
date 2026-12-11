import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";
import { blockedOrder } from "@/features/shipping/__fixtures__/ftl-load";
import { formatMoney } from "@/lib/format/money";

import { HandoverBlockedNotice } from "./HandoverBlockedNotice";

const B = UI_LABELS.shipping.waybill.blocked;

// HandoverReasonLink (A4) đọc quyền qua useCan; ở đây không cấp quyền nào → không có liên kết, chỉ kiểm tra lý do.
vi.mock("@/lib/auth/components/Can", () => ({
  useCan: () => false,
}));

describe("HandoverBlockedNotice — một lần ký thấy đủ mọi lý do (A3)", () => {
  it("đơn có hai lý do: liệt kê cả hai trong cùng một đơn", () => {
    render(
      <HandoverBlockedNotice
        orders={[
          blockedOrder({
            reasonCodes: ["ORDER_BALANCE_NOT_PAID", "ORDER_INVALID_TRANSITION"],
          }),
        ]}
      />,
    );
    const item = screen.getByRole("link", { name: "SO-2" }).closest("li");
    expect(item).not.toBeNull();
    const reasons = within(item as HTMLElement).getAllByRole("listitem");
    expect(reasons.map((li) => li.textContent)).toEqual([
      B.unpaidBatch(formatMoney(15_000_000, "VND"), 1),
      B.onHold,
    ]);
  });

  it("đơn một lý do: vẫn một câu sau mã đơn, không danh sách con", () => {
    render(<HandoverBlockedNotice orders={[blockedOrder()]} />);
    const item = screen.getByRole("link", { name: "SO-2" }).closest("li") as HTMLElement;
    expect(within(item).queryAllByRole("listitem")).toHaveLength(0);
    expect(item.textContent).toContain(B.unpaidBatch(formatMoney(15_000_000, "VND"), 1));
  });

  it("lý do của cả xe (hợp đồng P2, BR-23): chưa phân xe, tài xế không còn hợp lệ — câu tiếng Việt, không mã thô", () => {
    render(
      <HandoverBlockedNotice
        orders={[
          blockedOrder({
            reasonCode: "LOAD_NOT_ASSIGNED",
            reasonCodes: ["LOAD_NOT_ASSIGNED", "LOAD_DRIVER_NOT_ELIGIBLE"],
          }),
        ]}
      />,
    );
    const item = screen.getByRole("link", { name: "SO-2" }).closest("li") as HTMLElement;
    expect(
      within(item)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual([B.notAssigned, B.driverNotEligible]);
    expect(item.textContent).not.toMatch(/LOAD_/);
  });
});
