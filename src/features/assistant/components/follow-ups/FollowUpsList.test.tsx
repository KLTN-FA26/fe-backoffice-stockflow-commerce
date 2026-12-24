/**
 * Trang "Cần đôn đốc" (kế hoạch v2 FE-3): tải, rỗng 2 loại, lỗi, 403, truncated, cờ tắt, quyền xem, lọc header không gọi
 * lại API.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ASSISTANT_API,
  ASSISTANT_PERMISSIONS,
  ASSISTANT_STORAGE_KEYS,
} from "@/constants/assistant";
import { FOLLOW_UPS_LABELS } from "@/constants/labels-assistant-lists";
import { ApiError } from "@/lib/api/error";

import { followUpsFixture } from "../../__fixtures__/contract";
import { assistantCalls, mockAssistantApi, renderAssistant } from "../../__fixtures__/render";
import {
  DEFAULT_FOLLOW_UP_COLUMNS,
  FOLLOW_UP_COLUMN_ORDER,
  REQUIRED_FOLLOW_UP_COLUMNS,
} from "./follow-up-columns";
import { FollowUpsList } from "./FollowUpsList";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { RouteHandler } from "../../__fixtures__/render";

const P = ASSISTANT_PERMISSIONS;
const BASE = followUpsFixture.items[0];
const LATE_CODE = "PO-PRD-20261115-0003";
const SOON_CODE = "PO-PRD-20261120-0009";
/** Dòng thứ hai: ưu tiên thấp, kho khác, không có đơn bị ảnh hưởng, href lạ (không phải /admin/). */
const SOON = {
  ...BASE,
  productionOrderId: "00000000-0000-4000-8000-000000000099",
  code: SOON_CODE,
  warehouseCode: "HAN",
  reason: "DUE_SOON",
  daysLate: null,
  affects: [],
  priority: "LOW",
  href: "https://evil.example/x",
};
const TWO = { ...followUpsFixture, total: 2, items: [SOON, BASE] };

function setup({
  perms = [P.productionFollowUps],
  list = () => TWO,
  flag = true,
  searchParams = "",
}: {
  perms?: readonly PermissionCode[];
  list?: RouteHandler;
  flag?: boolean;
  searchParams?: string;
} = {}) {
  const spies = mockAssistantApi(perms, {
    get: { [ASSISTANT_API.productionFollowUps]: list },
  });
  renderAssistant(<FollowUpsList />, { flag, searchParams });
  return spies;
}

const listCalls = (get: ReturnType<typeof setup>["get"]) =>
  get.mock.calls.filter(([url]) => url === ASSISTANT_API.productionFollowUps).length;

const openMenu = async (code: string) => {
  await screen.findByRole("table");
  await userEvent.click(screen.getByRole("button", { name: `Thao tác cho ${code}` }));
};

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("FollowUpsList — tải và hiển thị", () => {
  it("gấp nhất lên đầu; mã kho in; lý do là chip; thùng đã nhận / tổng; đơn bị ảnh hưởng", async () => {
    // Bật mọi cột ("Đợt bị ảnh hưởng" tắt mặc định từ vòng sửa 1) để kiểm đủ nội dung từng ô
    localStorage.setItem(
      ASSISTANT_STORAGE_KEYS.followUpsConfig,
      JSON.stringify({ visibleColumns: FOLLOW_UP_COLUMN_ORDER }),
    );
    setup();
    expect(await screen.findByRole("link", { name: LATE_CODE })).toHaveAttribute(
      "href",
      BASE?.href,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Cần đôn đốc" })).toBeInTheDocument();
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows[0]).toHaveTextContent(LATE_CODE);
    expect(rows[0]).toHaveTextContent("Quá ngày cần hàng");
    expect(rows[0]).toHaveTextContent("HCM");
    expect(rows[0]).toHaveTextContent("10 / 40");
    expect(rows[0]).toHaveTextContent("SO-20261117-0123 · Đợt 1");
    expect(rows[0]).toHaveTextContent("Công ty TNHH Minh Phát");
    expect(rows[1]).toHaveTextContent("HAN");
    // href không phải /admin/ → chữ thường, không link
    expect(screen.queryByRole("link", { name: SOON_CODE })).not.toBeInTheDocument();
  });

  it("truncated=true → ghi rõ đang hiện N/total", async () => {
    setup({ list: () => ({ ...TWO, total: 75, truncated: true }) });
    expect(await screen.findByText(/Đang hiện 2\/75/)).toBeInTheDocument();
  });

  it("BE trả rỗng → 'Chưa có đơn cần đôn đốc'", async () => {
    setup({ list: () => ({ ...TWO, items: [], total: 0 }) });
    expect(await screen.findByText("Chưa có đơn cần đôn đốc")).toBeInTheDocument();
    expect(screen.queryByText("Không tìm thấy kết quả")).not.toBeInTheDocument();
  });

  it("lọc không ra → 'Không tìm thấy kết quả'", async () => {
    setup({ searchParams: "?reason=AT_RISK" });
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    expect(screen.queryByText("Chưa có đơn cần đôn đốc")).not.toBeInTheDocument();
  });

  it("BE trả 403 → 'Bạn không có quyền'", async () => {
    setup({
      list: () => {
        throw new ApiError(403, "FORBIDDEN", "Forbidden");
      },
    });
    expect(await screen.findByText("Bạn không có quyền")).toBeInTheDocument();
  });

  it("lỗi máy chủ → Thử lại gọi lại API", async () => {
    let fail = true;
    const { get } = setup({
      list: () => {
        if (fail) throw new ApiError(500, "INTERNAL_ERROR", "boom");
        return TWO;
      },
    });
    const retry = await screen.findByRole("button", { name: "Thử lại" });
    fail = false;
    await userEvent.click(retry);
    expect(await screen.findByRole("link", { name: LATE_CODE })).toBeInTheDocument();
    expect(listCalls(get)).toBe(2);
  });
});

describe("FollowUpsList — cờ và quyền", () => {
  it("cờ tắt → không render gì, không lệnh mạng tới /assistant", async () => {
    const { get } = setup({ flag: false });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(assistantCalls(get)).toBe(0);
  });

  it("có quyền xem đơn sản xuất → menu dòng chỉ có 'Xem đơn', không còn soạn tin", async () => {
    setup();
    await openMenu(LATE_CODE);
    expect(screen.getByRole("link", { name: "Xem đơn" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Soạn/ })).not.toBeInTheDocument();
  });

  it("Kế toán (không có production-orders:READ) → không có quyền, không lệnh mạng", async () => {
    const { get } = setup({ perms: [P.collections] });
    expect(await screen.findByText("Không có quyền truy cập")).toBeInTheDocument();
    expect(assistantCalls(get)).toBe(0);
  });
});

describe("FollowUpsList — lọc header và menu", () => {
  it("gõ lọc cột Kho in: lọc dòng, không gọi lại API", async () => {
    const { get } = setup();
    await screen.findByRole("table");
    await userEvent.click(screen.getByRole("button", { name: "Lọc Kho in" }));
    await userEvent.type(screen.getByLabelText("Lọc theo kho in…"), "han");
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: LATE_CODE })).not.toBeInTheDocument(),
    );
    expect(screen.getByText(SOON_CODE)).toBeInTheDocument();
    expect(listCalls(get)).toBe(1);
  });

  it("'Xem đơn' khoá khi href không phải trang back office", async () => {
    setup();
    await openMenu(SOON_CODE);
    expect(screen.getByRole("button", { name: /Xem đơn/ })).toBeDisabled();
  });
});

describe("FollowUpsList — cột mặc định vừa 1366px (vòng sửa 1, mục 1)", () => {
  const col = FOLLOW_UPS_LABELS.column;

  it("cột bắt buộc (hạn hoàn thành, số ngày trễ, đã nhận / tổng) nằm trong bộ mặc định", () => {
    for (const required of REQUIRED_FOLLOW_UP_COLUMNS)
      expect(DEFAULT_FOLLOW_UP_COLUMNS).toContain(required);
    expect(DEFAULT_FOLLOW_UP_COLUMNS).not.toContain("affects");
  });

  it("mặc định: header đúng bộ cột mặc định + Thao tác", async () => {
    setup();
    await screen.findByRole("link", { name: LATE_CODE });
    const headers = screen.getAllByRole("columnheader").map((h) => h.textContent?.trim());
    expect(headers).toEqual(
      expect.arrayContaining([col.expectedCompletion, col.daysLate, col.cartons]),
    );
    expect(headers.some((h) => h?.includes(col.affects))).toBe(false);
    expect(headers).toEqual(expect.arrayContaining([col.warehouse]));
  });
});
