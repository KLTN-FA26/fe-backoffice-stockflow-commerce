import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API, ASSISTANT_PERMISSIONS } from "@/constants/assistant";

import { ApiError } from "@/lib/api/error";

import { usageFixture } from "../../__fixtures__/contract";
import { assistantCalls, mockAssistantApi, renderAssistant } from "../../__fixtures__/render";
import { UsageView } from "./UsageView";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const P = ASSISTANT_PERMISSIONS;
const RANGE = "?from=2026-11-03&to=2026-12-02";

vi.mock("next/dynamic", () => ({
  // Biểu đồ recharts không vẽ được trong jsdom (không có kích thước): thay bằng chỗ giữ chỗ có tên
  default: () =>
    function ChartStub() {
      return <div role="img" aria-label="Biểu đồ lượt dùng" />;
    },
}));

afterEach(() => vi.restoreAllMocks());

function setup({
  permissions = [P.usageRead],
  handler = () => usageFixture,
  flag = true,
  searchParams = RANGE,
}: {
  permissions?: PermissionCode[];
  handler?: (params: unknown) => unknown;
  flag?: boolean;
  searchParams?: string;
} = {}) {
  const spies = mockAssistantApi(permissions, { get: { [ASSISTANT_API.usage]: handler } });
  renderAssistant(<UsageView />, { flag, searchParams });
  return spies;
}

const usageCalls = (get: ReturnType<typeof mockAssistantApi>["get"]) =>
  get.mock.calls.filter(([url]) => url === ASSISTANT_API.usage);

describe("UsageView (contract §5.2)", () => {
  it("gửi BE from / to của URL; biểu đồ + bảng số liệu với tên tính năng và vai trò", async () => {
    const { get } = setup();
    expect(await screen.findByRole("img", { name: "Biểu đồ lượt dùng" })).toBeInTheDocument();
    expect(usageCalls(get).at(-1)?.[1]).toMatchObject({
      params: { from: "2026-11-03", to: "2026-12-02" },
    });
    const table = screen.getByRole("table");
    expect(within(table).getByText("Hỏi trợ lý")).toBeInTheDocument();
    expect(
      within(table).getByText("Nhân viên kinh doanh + Quản lý kinh doanh"),
    ).toBeInTheDocument();
    expect(screen.getByText("Tổng 15 lượt trong khoảng đã chọn")).toBeInTheDocument();
  });

  it("không có ngày trên URL → mặc định 30 ngày gần nhất", async () => {
    const { get } = setup({ searchParams: "" });
    await screen.findByRole("table");
    const params = (usageCalls(get).at(-1)?.[1] as { params: { from: string; to: string } }).params;
    const days = (Date.parse(params.to) - Date.parse(params.from)) / 86_400_000 + 1;
    expect(days).toBe(30);
  });

  it("khoảng > 92 ngày → báo lỗi ngay, KHÔNG gọi BE", async () => {
    const { get } = setup({ searchParams: "?from=2026-01-01&to=2026-12-02" });
    expect(await screen.findByText("Chỉ xem được tối đa 92 ngày một lần")).toBeInTheDocument();
    expect(usageCalls(get)).toHaveLength(0);
  });

  it("đổi ngày bắt đầu quá xa → báo lỗi, không gọi thêm lệnh nào", async () => {
    const user = userEvent.setup();
    const { get } = setup();
    await screen.findByRole("table");
    const before = usageCalls(get).length;
    const from = screen.getByLabelText("Từ ngày");
    await user.clear(from);
    await user.type(from, "01012026");
    await user.tab();
    expect(await screen.findByText("Chỉ xem được tối đa 92 ngày một lần")).toBeInTheDocument();
    expect(usageCalls(get)).toHaveLength(before);
  });

  it("lọc tính năng trên URL (FE) → chỉ còn dòng của tính năng đó, không gọi lại BE", async () => {
    const { get } = setup({ searchParams: `${RANGE}&feature=work-queue` });
    const table = await screen.findByRole("table");
    expect(within(table).getByText("Việc cần xử lý")).toBeInTheDocument();
    expect(within(table).queryByText("Hỏi trợ lý")).not.toBeInTheDocument();
    expect(usageCalls(get)).toHaveLength(1);
  });

  it("chưa có lượt dùng khác lọc không ra", async () => {
    setup({ handler: () => ({ ...usageFixture, rows: [] }) });
    expect(await screen.findByText("Chưa có lượt dùng nào")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Biểu đồ lượt dùng" })).not.toBeInTheDocument();
  });

  it("lọc vai trò không ra → 'Không tìm thấy kết quả' + Bỏ bộ lọc", async () => {
    const user = userEvent.setup();
    setup({ searchParams: `${RANGE}&role=ACCOUNTANT` });
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bỏ bộ lọc" }));
    expect(await screen.findByText("Hỏi trợ lý")).toBeInTheDocument();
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

  it.each([
    ["chỉ feedbackRead", [P.feedbackRead]],
    ["không có quyền nào", [] as PermissionCode[]],
  ])("%s → 'không có quyền', không gọi /assistant", async (_name, permissions) => {
    const { get } = setup({ permissions });
    expect(await screen.findByText("Bạn không có quyền mở trang này.")).toBeInTheDocument();
    await waitFor(() => expect(assistantCalls(get)).toBe(0));
  });

  it("cờ tắt → không render gì, không lệnh mạng nào", () => {
    const { get } = setup({ flag: false });
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});
