/** Soát luồng 03/12 (BE-API L4–L7): thông báo tay đôi trên đơn nêu nhóm của nó, cùng chỗ với nhãn chat. */
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  ORDER_NOTIFICATION_CATEGORY_LABELS,
  QUOTE_FOLLOW_UP_NOTICE_LABELS,
  QUOTE_SALES_FOLLOW_UP_LABEL,
} from "@/constants/notifications";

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
  it.each(["ORDER_FLOW", "SALES_FOLLOW_UP"])("%s (nguồn đơn) → nhãn nhóm của đơn", (category) => {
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

describe("NotificationItems — theo dõi báo giá (HOP-DONG-API-A §2)", () => {
  const quote = (over: Partial<Notification>) =>
    notice({ sourceType: "QUOTE", sourceId: "q-1", link: "/admin/quotes/q-1", ...over });

  it.each([
    ["QUOTE", "quote:q-1:expiring:r2", QUOTE_FOLLOW_UP_NOTICE_LABELS.expiring],
    ["QUOTE", "quote:q-1:expired:r2", QUOTE_FOLLOW_UP_NOTICE_LABELS.expired],
    ["SALES_FOLLOW_UP", "quote-unanswered:q-1:r2", QUOTE_FOLLOW_UP_NOTICE_LABELS.unanswered],
    [
      "SALES_FOLLOW_UP",
      "quote-unanswered-again:q-1:r2",
      QUOTE_FOLLOW_UP_NOTICE_LABELS.unansweredAgain,
    ],
  ])("%s + %s → %s", (category, dedupeKey, label) => {
    render(<NotificationItems items={[quote({ category, dedupeKey })]} onSelect={vi.fn()} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it("không có khoá: báo giá → 'Báo giá'; việc của Sale trên báo giá không đọc thành việc trên đơn", () => {
    render(
      <NotificationItems
        items={[
          quote({ id: "77777777-7777-4777-8777-777777777771", category: "QUOTE" }),
          quote({ id: "77777777-7777-4777-8777-777777777772", category: "SALES_FOLLOW_UP" }),
        ]}
        onSelect={vi.fn()}
      />,
    );
    expect(screen.getByText(ORDER_NOTIFICATION_CATEGORY_LABELS.QUOTE!)).toBeInTheDocument();
    expect(screen.getByText(QUOTE_SALES_FOLLOW_UP_LABEL)).toBeInTheDocument();
    expect(screen.queryByText(ORDER_NOTIFICATION_CATEGORY_LABELS.SALES_FOLLOW_UP!)).toBeNull();
  });

  it("bấm thông báo → mở đúng dòng (link /admin/quotes/{id})", async () => {
    const onSelect = vi.fn();
    const item = quote({ category: "QUOTE", dedupeKey: "quote:q-1:expired:r1" });
    render(<NotificationItems items={[item]} onSelect={onSelect} />);
    screen.getByRole("button").click();
    expect(onSelect).toHaveBeenCalledWith(item);
  });
});
