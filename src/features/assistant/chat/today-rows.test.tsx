import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API, ASSISTANT_PERMISSIONS as P } from "@/constants/assistant";

import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { mockAssistantApi, renderAssistant } from "../__fixtures__/render";
import { TodayPanel } from "./components/TodayPanel";
import { todayRowView } from "./today-rows";

/** Dữ liệu cùng hình ảnh 11 (VPS): ngày ISO có offset, tiền số nguyên + currency, mã lý do giữ / trạng thái. */
const HELD_COLUMNS = [
  "id",
  "orderNumber",
  "placedAt",
  "total",
  "currency",
  "hold.reason",
  "hold.note",
  "hold.statusBeforeHold",
];
const HELD_ROW = {
  id: "018f0000-0000-7000-8000-000000000019",
  orderNumber: "SO-20261201-000019",
  placedAt: "2026-12-01T10:57:03+07:00",
  total: 2764888,
  currency: "VND",
  "hold.reason": "INVENTORY",
  "hold.note": "Thiếu nắp ly",
  "hold.statusBeforeHold": "READY_TO_FULFILL",
  newCode: "SOME_NEW_CODE",
};

afterEach(() => vi.restoreAllMocks());

describe("todayRowView (vòng sửa 1, mục 2)", () => {
  it("mã đơn là tiêu đề có link, tiền theo currency của dòng, ngày định dạng, enum thành nhãn, bỏ id + currency", () => {
    const view = todayRowView(HELD_ROW, [...HELD_COLUMNS, "newCode"]);
    expect(view.title).toEqual({
      text: "SO-20261201-000019",
      href: "/admin/orders?q=SO-20261201-000019",
    });
    expect(view.money).toBe(formatMoney(2764888, "VND"));
    const byKey = Object.fromEntries(view.fields.map((f) => [f.key, f]));
    expect(byKey.placedAt?.text).toBe(formatDateTime("2026-12-01T10:57:03+07:00"));
    expect(byKey["hold.reason"]?.text).toBe("Thiếu hàng / lệch tồn kho");
    expect(byKey["hold.reason"]?.label).toBe("Lý do giữ");
    expect(byKey["hold.statusBeforeHold"]?.text).not.toBe("READY_TO_FULFILL");
    expect(byKey.newCode?.text).toBe("Some new code");
    expect(Object.keys(byKey)).not.toContain("currency");
    expect(Object.keys(byKey)).not.toContain("id");
  });

  it("tiền USD dùng đúng currency của dòng", () => {
    const view = todayRowView({ orderNumber: "SO-1-2", total: 1200, currency: "USD" }, [
      "orderNumber",
      "total",
      "currency",
    ]);
    expect(view.money).toBe(formatMoney(1200, "USD"));
  });
});

describe("TodayPanel — danh sách gọn, không bảng", () => {
  it("không có bảng / giá trị thô; mã đơn là link; tiền mono tabular", async () => {
    mockAssistantApi([P.conversationsRead], {
      get: {
        [ASSISTANT_API.today]: () => ({
          generatedAt: "2026-12-02T01:30:00Z",
          sections: [
            {
              key: "heldOrders",
              tool: "findOrders",
              outcome: "OK",
              table: {
                key: "heldOrders",
                tool: "findOrders",
                columns: HELD_COLUMNS,
                rows: [HELD_ROW],
                total: 1,
                truncated: false,
              },
              note: null,
            },
          ],
        }),
      },
    });
    renderAssistant(<TodayPanel enabled />);
    const list = await screen.findByRole("list", { name: "Đơn đang bị giữ" });
    expect(screen.queryByRole("table")).toBeNull();
    expect(within(list).getByRole("link", { name: "SO-20261201-000019" })).toHaveAttribute(
      "href",
      "/admin/orders?q=SO-20261201-000019",
    );
    // So nguyên văn textContent: Intl chèn khoảng trắng không ngắt trước "₫"
    const money = within(list).getByText(
      (_, element) =>
        element?.tagName === "SPAN" && element.textContent === formatMoney(2764888, "VND"),
    );
    expect(money).toHaveClass("tabular-nums");
    for (const raw of [
      "2026-12-01T10:57:03+07:00",
      "2764888",
      "INVENTORY",
      "READY_TO_FULFILL",
      "VND",
    ])
      expect(list).not.toHaveTextContent(new RegExp(`(^|[^\\d])${raw}($|[^\\d])`));
    expect(list).toHaveTextContent("Thiếu hàng / lệch tồn kho");
  });
});
