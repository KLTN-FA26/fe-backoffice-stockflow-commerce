import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API, ASSISTANT_PERMISSIONS } from "@/constants/assistant";

import { ApiError } from "@/lib/api/error";
import { formatMoney } from "@/lib/format/money";

import { nextStepsFixture } from "../../../__fixtures__/contract";
import { assistantCalls, mockAssistantApi, renderAssistant } from "../../../__fixtures__/render";
import { NEXT_STEPS_LINE_CLASS } from "../next-steps-parts";
import { NextStepsPanel } from "../NextStepsPanel";

import type { PermissionCode } from "@/lib/auth/me-permissions";

afterEach(() => vi.restoreAllMocks());

/** Chữ trên DOM đã chuẩn hoá khoảng trắng (NBSP của `Intl` → dấu cách). */
const money = (amount: number) => formatMoney(amount).replace(/\s/g, " ");

const ORDER = nextStepsFixture.orderNumber;
const URL = ASSISTANT_API.nextSteps(ORDER);
const TITLE = "Vì sao đơn chưa chạy?";
const SALES: PermissionCode[] = [ASSISTANT_PERMISSIONS.nextSteps];

function setup(
  handler: () => unknown = () => nextStepsFixture,
  permissions: readonly PermissionCode[] = SALES,
  flag = true,
) {
  const spy = mockAssistantApi(permissions, { get: { [URL]: handler } });
  renderAssistant(<NextStepsPanel orderNumber={ORDER} currency="VND" />, { flag });
  return spy;
}

/** Khối ẩn thì không có gì trên DOM để chờ: chờ lệnh đã gọi rồi cho nó trả kết quả. */
/** Khung chờ, dòng gọn, dòng lỗi cùng một lớp chiều cao — các khối cũ của trang đơn không nhảy. */
const expectLineHeight = (element: HTMLElement) => {
  for (const cls of NEXT_STEPS_LINE_CLASS.split(" ")) expect(element.className).toContain(cls);
};

const settled = async (get: Parameters<typeof assistantCalls>[0]) => {
  await waitFor(() => expect(assistantCalls(get)).toBe(1));
  await new Promise((resolve) => setTimeout(resolve, 30));
};

describe("NextStepsPanel (contract §1.1)", () => {
  it("vướng mắc: chip waitingOn, tiêu đề (link /admin), chi tiết, việc tiếp theo, đợt + số tiền", async () => {
    setup();
    const panel = await screen.findByRole("region", { name: TITLE });
    await within(panel).findByText("Chờ Kế toán");
    expect(within(panel).getByRole("link", { name: "Đơn đang bị giữ vì công nợ" })).toHaveAttribute(
      "href",
      "/admin/orders/credit-holds",
    );
    expect(within(panel).getByText("Khách vượt hạn mức")).toBeInTheDocument();
    expect(within(panel).getByText("Kế toán xét duyệt vượt hạn mức")).toBeInTheDocument();
    expect(within(panel).getByText("Đợt giao 2")).toBeInTheDocument();
    expect(within(panel).getByText(money(50_000_000))).toBeInTheDocument();
    // notChecked: dòng xám, không bao giờ "không có gì chặn"
    expect(within(panel).getByText("Chưa kiểm được: Lệnh sản xuất")).toBeInTheDocument();
    expect(within(panel).queryByText(/không có gì chặn/i)).not.toBeInTheDocument();
    expect(within(panel).queryByText("Còn vướng mắc khác")).not.toBeInTheDocument();
  });

  it("số tiền theo tiền tệ của đơn truyền qua khe", async () => {
    mockAssistantApi(SALES, { get: { [URL]: () => nextStepsFixture } });
    renderAssistant(<NextStepsPanel orderNumber={ORDER} currency="USD" />);
    expect(
      await screen.findByText(formatMoney(50_000_000, "USD").replace(/\s/g, " ")),
    ).toBeInTheDocument();
  });

  it("movingNormally → chỉ một dòng gọn, không panel (không tiêu đề, không mô tả)", async () => {
    setup(() => ({ ...nextStepsFixture, blockers: [], notChecked: [], movingNormally: true }));
    const line = await screen.findByRole("region", { name: TITLE });
    expect(within(line).getByText("Đơn đang chạy bình thường")).toBeInTheDocument();
    expect(within(line).queryByRole("heading")).not.toBeInTheDocument();
    expectLineHeight(line);
  });

  it("đang tải → khung chờ đúng chiều cao dòng gọn", async () => {
    const { get } = mockAssistantApi(SALES, { get: { [URL]: () => nextStepsFixture } });
    get.mockImplementation(async (url: string) =>
      url === "/identity/me/permissions"
        ? { data: { roles: ["TEST"], permissions: SALES, dataScope: "ALL" } }
        : new Promise(() => undefined),
    );
    renderAssistant(<NextStepsPanel orderNumber={ORDER} currency="VND" />);
    const busy = await screen.findByRole("status", { name: "Đang kiểm đơn" });
    expect(busy).toHaveAttribute("aria-busy", "true");
    expectLineHeight(busy);
    expect(assistantCalls(get)).toBe(1);
  });

  it("đơn không còn chạy → statusLabel", async () => {
    setup(() => ({
      ...nextStepsFixture,
      status: "CLOSED",
      statusLabel: "Đã đóng",
      blockers: [],
      notChecked: [],
    }));
    expect(await screen.findByText("Đơn không còn chạy: Đã đóng")).toBeInTheDocument();
  });

  it("chỉ có notChecked → trạng thái + 'Chưa kiểm được', không kết luận gì thêm", async () => {
    setup(() => ({ ...nextStepsFixture, blockers: [], notChecked: ["INSTALLMENTS", "HANDOVER"] }));
    expect(
      await screen.findByText("Chưa kiểm được: Số tiền đợt thanh toán, Bàn giao đợt giao"),
    ).toBeInTheDocument();
    expect(screen.getByText("Trạng thái: Đang giữ")).toBeInTheDocument();
    expect(screen.queryByText("Đơn đang chạy bình thường")).not.toBeInTheDocument();
  });

  it("blockersTruncated → 'Còn vướng mắc khác'; waitingOn lạ → 'Khác'", async () => {
    setup(() => ({
      ...nextStepsFixture,
      blockers: [{ code: "NEW_CODE", waitingOn: "ROBOT", title: "Vướng mới" }],
      blockersTruncated: true,
    }));
    expect(await screen.findByText("Còn vướng mắc khác")).toBeInTheDocument();
    expect(screen.getByText("Khác")).toBeInTheDocument();
    // href null → chữ thường, không link
    expect(screen.queryByRole("link", { name: "Vướng mới" })).not.toBeInTheDocument();
  });

  it("lỗi 5xx → câu báo + Thử lại", async () => {
    setup(() => {
      throw new ApiError(500, "INTERNAL_ERROR", "");
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("Không tải được dữ liệu của trợ lý");
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
    // Lỗi là dòng gọn cùng chiều cao, không panel có tiêu đề
    expect(screen.queryByRole("heading", { name: TITLE })).not.toBeInTheDocument();
    expectLineHeight(screen.getByRole("region", { name: TITLE }));
  });

  it("403 → khối tự ẩn", async () => {
    const { get } = setup(() => {
      throw new ApiError(403, "FORBIDDEN", "Access denied");
    });
    await settled(get);
    expect(screen.queryByRole("region", { name: TITLE })).not.toBeInTheDocument();
  });

  it.each<[string, PermissionCode[], number]>([
    ["Kho (không có sales-orders:READ)", ["inventory-stock-packages:READ"], 0],
    ["Kế toán chỉ đọc đợt thanh toán", ["payment-installments:READ"], 0],
    ["Sale", SALES, 1],
    ["Sales Manager", [...SALES, "sales-quote-price-approvals:APPROVE"], 1],
  ])("phân quyền: %s → %i lệnh gọi", async (_name, permissions, calls) => {
    const { get } = setup(() => nextStepsFixture, permissions);
    if (calls > 0) await screen.findByRole("region", { name: TITLE });
    else await waitFor(() => expect(get).toHaveBeenCalled());
    expect(assistantCalls(get)).toBe(calls);
  });

  it("cờ tắt: không render, không lệnh mạng", async () => {
    const { get } = setup(() => nextStepsFixture, SALES, false);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("region", { name: TITLE })).not.toBeInTheDocument();
    expect(assistantCalls(get)).toBe(0);
  });
});
