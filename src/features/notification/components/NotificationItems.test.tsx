/** Soát luồng 03/12 (BE-API L4–L7): thông báo tay đôi trên đơn nêu nhóm của nó, cùng chỗ với nhãn chat. */
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ORDER_NOTIFICATION_CATEGORY_LABELS } from "@/constants/notifications";

import { NotificationItems } from "./NotificationItems";

import type { Notification } from "../types";

const notice = (over: Partial<Notification>): Notification => ({
  id: "77777777-7777-4777-8777-777777777777",
  category: "ORDER_FLOW",
  severity: "INFO",
  title: "Đợt 1 của đơn SO-1 đủ hàng — chờ xuất kho",
  link: "/admin/orders/o-1",
  sourceType: "ORDER",
  sourceId: "o-1",
  createdAt: "2026-12-03T01:00:00Z",
  read: false,
  ...over,
});

describe("NotificationItems — nhóm thông báo của đơn", () => {
  it.each(["ORDER_FLOW", "SALES_FOLLOW_UP"])("%s → nhãn nhóm của đơn", (category) => {
    render(<NotificationItems items={[notice({ category })]} onSelect={vi.fn()} />);
    expect(screen.getByText(ORDER_NOTIFICATION_CATEGORY_LABELS[category]!)).toBeInTheDocument();
  });

  it("nhóm khác (hoá đơn) → không gắn nhãn đơn", () => {
    render(<NotificationItems items={[notice({ category: "EINVOICE_DUE" })]} onSelect={vi.fn()} />);
    for (const label of Object.values(ORDER_NOTIFICATION_CATEGORY_LABELS)) {
      expect(screen.queryByText(label)).not.toBeInTheDocument();
    }
  });
});
