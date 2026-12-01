import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API, ASSISTANT_PERMISSIONS } from "@/constants/assistant";
import { CLIPBOARD_LABELS } from "@/constants";

import { ApiError } from "@/lib/api/error";

import { toast } from "@/components/shared/Toast";

import { markedAnswerPageFixture } from "../../__fixtures__/contract";
import { assistantCalls, mockAssistantApi, renderAssistant } from "../../__fixtures__/render";
import { MarkedAnswerList } from "./MarkedAnswerList";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const P = ASSISTANT_PERMISSIONS;
const EMPTY_PAGE = { ...markedAnswerPageFixture, items: [], totalElements: 0, totalPages: 0 };

afterEach(() => vi.restoreAllMocks());

function setup({
  permissions = [P.feedbackRead],
  handler = () => markedAnswerPageFixture,
  flag = true,
  searchParams = "",
}: {
  permissions?: PermissionCode[];
  handler?: (params: unknown) => unknown;
  flag?: boolean;
  searchParams?: string;
} = {}) {
  const spies = mockAssistantApi(permissions, { get: { [ASSISTANT_API.markedAnswers]: handler } });
  renderAssistant(<MarkedAnswerList />, { flag, searchParams });
  return spies;
}

/** Tham số của lệnh `GET /assistant/feedback` cuối cùng. */
function lastParams(get: ReturnType<typeof mockAssistantApi>["get"]) {
  const calls = get.mock.calls.filter(([url]) => url === ASSISTANT_API.markedAnswers);
  return (calls.at(-1)?.[1] as { params?: Record<string, unknown> } | undefined)?.params;
}

describe("MarkedAnswerList (contract §5.1)", () => {
  it("hiện câu hỏi, câu trả lời, công cụ + kết quả, góp ý, vai trò và kho người chấm — không hiện UUID", async () => {
    setup();
    expect(await screen.findByText("Còn bao nhiêu CUP-A?")).toBeInTheDocument();
    expect(screen.getByText("Kho HCM còn 10.")).toBeInTheDocument();
    // Chỉ tên công cụ là mono; chip đọc thành "getStockLevels · Đã tra"
    const tool = screen.getByText("getStockLevels");
    expect(tool).toHaveClass("font-mono");
    expect(tool.parentElement).toHaveTextContent("getStockLevels · Đã tra");
    // Cột "Đánh giá" bằng chữ
    expect(screen.getAllByText("Bị chấm sai").length).toBeGreaterThan(0);
    expect(screen.getByText("Số tồn của kho EVN không đúng")).toBeInTheDocument();
    expect(screen.getByText("Quản lý kho")).toBeInTheDocument();
    expect(screen.getByText("HCM")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/018f0000-0000-7000/);
  });

  it("mặc định gửi BE verdict=DOWN, trang 0, size ≤ 50", async () => {
    const { get } = setup();
    await screen.findByText("Còn bao nhiêu CUP-A?");
    expect(lastParams(get)).toMatchObject({ verdict: "DOWN", page: 0 });
    expect(Number(lastParams(get)?.size)).toBeLessThanOrEqual(50);
  });

  it("chọn 'Được chấm đúng' đổi tham số verdict gửi BE", async () => {
    const user = userEvent.setup();
    const { get } = setup();
    await screen.findByText("Còn bao nhiêu CUP-A?");
    await user.click(screen.getByRole("button", { name: /Được chấm đúng/ }));
    await waitFor(() => expect(lastParams(get)).toMatchObject({ verdict: "UP" }));
  });

  it("khoảng ngày trên URL gửi BE from / to", async () => {
    const { get } = setup({ searchParams: "?from=2026-11-01&to=2026-11-30&verdict=UP" });
    await screen.findByText("Còn bao nhiêu CUP-A?");
    expect(lastParams(get)).toMatchObject({ verdict: "UP", from: "2026-11-01", to: "2026-11-30" });
  });

  it("chưa có dữ liệu (không lọc) khác lọc không ra (có lọc → nút Bỏ bộ lọc)", async () => {
    setup({ handler: () => EMPTY_PAGE });
    expect(await screen.findByText("Chưa có câu trả lời nào bị chấm")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Bỏ bộ lọc" })).not.toBeInTheDocument();
  });

  it("lọc ngày không ra → 'Không tìm thấy kết quả' + Bỏ bộ lọc", async () => {
    setup({ handler: () => EMPTY_PAGE, searchParams: "?from=2026-11-01" });
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bỏ bộ lọc" })).toBeInTheDocument();
  });

  it("lỗi máy chủ → báo lỗi có nút Thử lại", async () => {
    setup({
      handler: () => {
        throw new ApiError(500, "INTERNAL", "boom");
      },
    });
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });

  it("BE trả 403 → 'Bạn không có quyền'", async () => {
    setup({
      handler: () => {
        throw new ApiError(403, "FORBIDDEN", "no");
      },
    });
    expect(await screen.findByText("Bạn không có quyền")).toBeInTheDocument();
  });

  it("đang tải → skeleton, chưa có bảng", () => {
    setup({ handler: () => new Promise(() => {}) });
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it.each([
    ["chỉ usageRead", [P.usageRead]],
    ["không có quyền nào", [] as PermissionCode[]],
  ])("%s → trang 'không có quyền', không gọi /assistant", async (_name, permissions) => {
    const { get } = setup({ permissions });
    expect(await screen.findByText("Bạn không có quyền mở trang này.")).toBeInTheDocument();
    expect(assistantCalls(get)).toBe(0);
  });

  it("cờ tắt → không render gì, không lệnh mạng nào", () => {
    const { get } = setup({ flag: false });
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it("menu ⋯ → 'Sao chép thành ca kiểm thử' chép goldenCase dạng JSON", async () => {
    const user = userEvent.setup();
    const success = vi.spyOn(toast, "success").mockImplementation(() => "");
    setup();
    await user.click(await screen.findByRole("button", { name: /Thao tác với câu trả lời/ }));
    await user.click(screen.getByRole("button", { name: "Sao chép thành ca kiểm thử" }));
    const copied = await navigator.clipboard.readText();
    expect(copied).toBe(JSON.stringify(markedAnswerPageFixture.items[0]?.goldenCase, null, 2));
    expect(success).toHaveBeenCalled();
  });

  it("trình duyệt không có clipboard → báo lỗi", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
    const error = vi.spyOn(toast, "error").mockImplementation(() => "");
    setup();
    await user.click(await screen.findByRole("button", { name: /Thao tác với câu trả lời/ }));
    await user.click(screen.getByRole("button", { name: "Sao chép thành ca kiểm thử" }));
    await waitFor(() => expect(error).toHaveBeenCalledWith(CLIPBOARD_LABELS.failed));
  });
});
