/**
 * Trang "Cần đôn đốc" (kế hoạch v2 FE-3): tải, rỗng 2 loại, lỗi, 403, truncated, cờ tắt, ≥ 3 bộ quyền (mục soạn tin chỉ
 * khi có `production-orders:UPDATE`), hộp nháp, lọc header không gọi lại API.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ASSISTANT_API,
  ASSISTANT_PERMISSIONS,
  ASSISTANT_STORAGE_KEYS,
} from "@/constants/assistant";
import { FOLLOW_UPS_LABELS } from "@/constants/labels-assistant-lists";
import { ApiError } from "@/lib/api/error";

import { draftFixture, followUpsFixture } from "../../__fixtures__/contract";
import { assistantCalls, mockAssistantApi, renderAssistant } from "../../__fixtures__/render";
import {
  DEFAULT_FOLLOW_UP_COLUMNS,
  FOLLOW_UP_COLUMN_ORDER,
  REQUIRED_FOLLOW_UP_COLUMNS,
} from "./follow-up-columns";
import { NAME_WIDTH } from "../list-cells";
import { FollowUpsList } from "./FollowUpsList";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { RouteHandler } from "../../__fixtures__/render";

const P = ASSISTANT_PERMISSIONS;
const BASE = followUpsFixture.items[0];
const LATE_CODE = "PO-PRD-20261115-0003";
const SOON_CODE = "PO-PRD-20261120-0009";
/** Dòng thứ hai: ưu tiên thấp, nhà sản xuất có tên, không có đơn bị ảnh hưởng, href lạ (không phải /admin/). */
const SOON = {
  ...BASE,
  productionOrderId: "00000000-0000-4000-8000-000000000099",
  code: SOON_CODE,
  producer: "Xưởng In Hoà Bình",
  reason: "DUE_SOON",
  daysLate: null,
  affects: [],
  priority: "LOW",
  href: "https://evil.example/x",
};
const TWO = { ...followUpsFixture, total: 2, items: [SOON, BASE] };
const DRAFT_URL = ASSISTANT_API.producerMessageDraft(BASE?.productionOrderId ?? "");

function setup({
  perms = [P.productionFollowUps, P.producerMessageDraft],
  list = () => TWO,
  draft = () => ({ draft: draftFixture }),
  flag = true,
  searchParams = "",
}: {
  perms?: readonly PermissionCode[];
  list?: RouteHandler;
  draft?: RouteHandler;
  flag?: boolean;
  searchParams?: string;
} = {}) {
  const spies = mockAssistantApi(perms, {
    get: { [ASSISTANT_API.productionFollowUps]: list },
    post: { [DRAFT_URL]: draft },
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
  it("gấp nhất lên đầu; nhà sản xuất null → —; lý do là chip; thùng đã nhận / tổng; đơn bị ảnh hưởng", async () => {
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
    expect(rows[0]).toHaveTextContent("—");
    expect(rows[0]).toHaveTextContent("10 / 40");
    expect(rows[0]).toHaveTextContent("SO-20261117-0123 · Đợt 1");
    expect(rows[0]).toHaveTextContent("Công ty TNHH Minh Phát");
    expect(rows[1]).toHaveTextContent("Xưởng In Hoà Bình");
    // href không phải /admin/ → chữ thường, không link
    expect(screen.queryByRole("link", { name: SOON_CODE })).not.toBeInTheDocument();
  });

  it("truncated=true → ghi rõ đang hiện N/total", async () => {
    setup({ list: () => ({ ...TWO, total: 75, truncated: true }) });
    expect(await screen.findByText(/Đang hiện 2\/75/)).toBeInTheDocument();
  });

  it("BE trả rỗng → 'Chưa có lệnh cần đôn đốc'", async () => {
    setup({ list: () => ({ ...TWO, items: [], total: 0 }) });
    expect(await screen.findByText("Chưa có lệnh cần đôn đốc")).toBeInTheDocument();
    expect(screen.queryByText("Không tìm thấy kết quả")).not.toBeInTheDocument();
  });

  it("lọc không ra → 'Không tìm thấy kết quả'", async () => {
    setup({ searchParams: "?reason=AT_RISK" });
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    expect(screen.queryByText("Chưa có lệnh cần đôn đốc")).not.toBeInTheDocument();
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

  it("Điều phối sản xuất (READ + UPDATE) → có 'Soạn tin gửi nhà sản xuất'", async () => {
    setup();
    await openMenu(LATE_CODE);
    expect(screen.getByRole("button", { name: "Soạn tin gửi nhà sản xuất" })).toBeInTheDocument();
  });

  it("Quản lý kho / Sale chỉ đọc (READ) → thấy bảng, không có mục soạn tin", async () => {
    setup({ perms: [P.productionFollowUps] });
    await openMenu(LATE_CODE);
    expect(screen.getByRole("link", { name: "Xem lệnh" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Soạn tin gửi nhà sản xuất" }),
    ).not.toBeInTheDocument();
  });

  it("Kế toán (không có production-orders:READ) → không có quyền, không lệnh mạng", async () => {
    const { get } = setup({ perms: [P.collections] });
    expect(await screen.findByText("Không có quyền truy cập")).toBeInTheDocument();
    expect(assistantCalls(get)).toBe(0);
  });
});

describe("FollowUpsList — lọc header và menu", () => {
  it("gõ lọc cột Nhà sản xuất: lọc dòng, không gọi lại API", async () => {
    const { get } = setup();
    await screen.findByRole("table");
    await userEvent.click(screen.getByRole("button", { name: "Lọc Nhà sản xuất" }));
    await userEvent.type(screen.getByLabelText("Lọc theo nhà sản xuất…"), "hoa binh");
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: LATE_CODE })).not.toBeInTheDocument(),
    );
    expect(screen.getByText(SOON_CODE)).toBeInTheDocument();
    expect(listCalls(get)).toBe(1);
  });

  it("'Xem lệnh' khoá khi href không phải trang back office", async () => {
    setup();
    await openMenu(SOON_CODE);
    expect(screen.getByRole("button", { name: /Xem lệnh/ })).toBeDisabled();
  });

  it("'Soạn tin gửi nhà sản xuất' → soạn nháp, không có nút gửi", async () => {
    const { post } = setup();
    await openMenu(LATE_CODE);
    await userEvent.click(screen.getByRole("button", { name: "Soạn tin gửi nhà sản xuất" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: /Soạn nháp/ }));
    expect(await within(dialog).findByLabelText("Nội dung nháp")).toHaveValue(draftFixture.text);
    expect(post).toHaveBeenCalledWith(DRAFT_URL);
    expect(within(dialog).queryByRole("button", { name: /gửi/i })).not.toBeInTheDocument();
  });
});

describe("FollowUpsList — cột mặc định vừa 1366px (vòng sửa 1, mục 1)", () => {
  const col = FOLLOW_UPS_LABELS.column;

  it("cột bắt buộc (hạn hoàn thành, số ngày trễ, đã nhận / tổng) nằm trong bộ mặc định", () => {
    for (const required of REQUIRED_FOLLOW_UP_COLUMNS)
      expect(DEFAULT_FOLLOW_UP_COLUMNS).toContain(required);
    expect(DEFAULT_FOLLOW_UP_COLUMNS).not.toContain("affects");
  });

  it("mặc định: header đúng bộ cột mặc định + Thao tác; nhà sản xuất cắt '…' kèm title", async () => {
    setup();
    await screen.findByRole("link", { name: LATE_CODE });
    const headers = screen.getAllByRole("columnheader").map((h) => h.textContent?.trim());
    expect(headers).toEqual(
      expect.arrayContaining([col.expectedCompletion, col.daysLate, col.cartons]),
    );
    expect(headers.some((h) => h?.includes(col.affects))).toBe(false);
    const producer = screen.getByText("Xưởng In Hoà Bình");
    expect(producer).toHaveAttribute("title", "Xưởng In Hoà Bình");
    expect(producer).toHaveClass("truncate");
  });
});

describe("FollowUpsList — tên / mã dài cỡ dữ liệu thật (vòng sửa 2)", () => {
  const LONG = "Công ty TNHH Hộp Giấy Việt Nam Xuất Khẩu Toàn Cầu";

  it("nhà sản xuất dài: giới hạn rộng (NAME_WIDTH) + truncate + title đủ tên; mã dài vẫn là link", async () => {
    setup({
      list: () => ({
        ...TWO,
        items: [{ ...BASE, code: "PRD-20261105-7087", producer: LONG }],
        total: 1,
      }),
    });
    expect(await screen.findByRole("link", { name: "PRD-20261105-7087" })).toBeInTheDocument();
    const producer = screen.getByTitle(LONG);
    expect(producer).toHaveClass("truncate", NAME_WIDTH.producer);
    expect(producer).toHaveTextContent(LONG);
  });
});
