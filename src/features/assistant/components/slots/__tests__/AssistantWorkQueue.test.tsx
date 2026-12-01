import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API, ASSISTANT_PERMISSIONS } from "@/constants/assistant";

import { ApiError } from "@/lib/api/error";

import { workQueueFixture } from "../../../__fixtures__/contract";
import { assistantCalls, mockAssistantApi, renderAssistant } from "../../../__fixtures__/render";
import { AssistantShiftSummary, AssistantWorkQueue } from "../work-queue/AssistantWorkQueue";

import type { PermissionCode } from "@/lib/auth/me-permissions";

afterEach(() => vi.restoreAllMocks());

const READER: PermissionCode[] = [ASSISTANT_PERMISSIONS.conversationsRead];
const TITLE = "Việc cần xử lý (trợ lý)";

function setup(
  permissions: readonly PermissionCode[] = READER,
  handler: (params: unknown) => unknown = () => workQueueFixture,
  flag = true,
  ui = <AssistantWorkQueue />,
) {
  const spy = mockAssistantApi(permissions, { get: { [ASSISTANT_API.workQueue]: handler } });
  renderAssistant(ui, { flag });
  return spy;
}

describe("AssistantWorkQueue (contract §3.1)", () => {
  it("mỗi section một thẻ: số lượng, chấm mức độ, dòng có link, 'Xem tất cả' theo href", async () => {
    setup();
    const block = await screen.findByRole("region", { name: TITLE });
    const held = await within(block).findByRole("region", { name: "Đơn đang giữ" });
    expect(within(held).getByRole("heading")).toHaveTextContent("Đơn đang giữ2");
    expect(within(held).getByText("Cần xử lý")).toBeInTheDocument();
    expect(within(held).getByRole("link", { name: "SO-20261120-0001" })).toHaveAttribute(
      "href",
      "/admin/orders/018f0000-0000-7000-8000-000000000001",
    );
    expect(within(held).getByRole("link", { name: "Xem tất cả" })).toHaveAttribute(
      "href",
      "/admin/orders?status=On%20Hold",
    );
    // count = 0 vẫn là số thật; không có dòng → "Không có việc nào"
    const payment = within(block).getByRole("region", { name: "Đơn chờ thanh toán" });
    expect(within(payment).getByRole("heading")).toHaveTextContent("Đơn chờ thanh toán0");
    expect(within(payment).getByText("Không có việc nào")).toBeInTheDocument();
  });

  it("section failed: không số, không link, 'Không tải được phần này'", async () => {
    setup();
    const late = await screen.findByRole("region", { name: "Lệnh sản xuất trễ" });
    expect(within(late).getByRole("heading")).toHaveTextContent(/^Lệnh sản xuất trễ$/);
    expect(within(late).getByText("Không tải được phần này")).toBeInTheDocument();
    expect(within(late).queryByRole("link")).not.toBeInTheDocument();
  });

  it("count=null (section không lỗi) → không hiện số; href ngoài /admin → không link", async () => {
    setup(READER, () => ({
      generatedAt: "2026-12-02T01:30:00Z",
      sections: [
        {
          key: "einvoicesToIssue",
          title: "Hoá đơn cần phát hành",
          severity: "INFO",
          href: "https://evil.example/x",
          items: [{ label: "Hoá đơn nháp 1" }],
          failed: false,
        },
      ],
    }));
    const card = await screen.findByRole("region", { name: "Hoá đơn cần phát hành" });
    expect(within(card).getByRole("heading")).toHaveTextContent(/^Hoá đơn cần phát hành$/);
    expect(within(card).queryByRole("link")).not.toBeInTheDocument();
    expect(within(card).getByText("Hoá đơn nháp 1")).toBeInTheDocument();
  });

  it("đang tải: khung chờ đúng lưới", async () => {
    setup(READER, () => new Promise(() => undefined));
    expect(await screen.findByLabelText("Đang tải việc cần xử lý")).toHaveAttribute(
      "aria-busy",
      "true",
    );
  });

  it("lỗi 5xx: báo lỗi + Thử lại", async () => {
    setup(READER, () => {
      throw new ApiError(500, "INTERNAL_ERROR", "");
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("Không tải được dữ liệu của trợ lý");
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });

  it("403 → khối tự ẩn", async () => {
    const { get } = setup(READER, () => {
      throw new ApiError(403, "FORBIDDEN", "Access denied");
    });
    await waitFor(() => {
      expect(assistantCalls(get)).toBe(1);
      expect(screen.queryByLabelText("Đang tải việc cần xử lý")).not.toBeInTheDocument();
    });
    expect(screen.queryByRole("region", { name: TITLE })).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("không section nào (người dùng không có quyền màn nào) → ẩn", async () => {
    const { get } = setup(READER, () => ({ generatedAt: "2026-12-02T01:30:00Z", sections: [] }));
    await waitFor(() => {
      expect(assistantCalls(get)).toBe(1);
      expect(screen.queryByLabelText("Đang tải việc cần xử lý")).not.toBeInTheDocument();
    });
    expect(screen.queryByRole("region", { name: TITLE })).not.toBeInTheDocument();
  });

  it.each<[string, PermissionCode[], number]>([
    ["không có quyền nào", [], 0],
    ["chỉ quyền màn đơn, thiếu assistant-conversations:READ", ["sales-orders:READ"], 0],
    ["có assistant-conversations:READ", READER, 1],
    ["Admin: đủ quyền", [...READER, "sales-orders:READ", "payment-installments:READ"], 1],
  ])("phân quyền: %s → %i lệnh gọi", async (_name, permissions, calls) => {
    const { get } = setup(permissions);
    if (calls > 0) await screen.findByRole("region", { name: TITLE });
    else await waitFor(() => expect(get).toHaveBeenCalled());
    expect(assistantCalls(get)).toBe(calls);
  });

  it("cờ ASSISTANT_UI tắt: không render, không lệnh mạng tới /assistant", async () => {
    const { get } = setup(READER, () => workQueueFixture, false);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("region", { name: TITLE })).not.toBeInTheDocument();
    expect(assistantCalls(get)).toBe(0);
  });
});

describe("AssistantShiftSummary — tóm tắt đầu ca trên sơ đồ kho", () => {
  it("gửi tiền tố mã kho của URL (contract §3.1 `warehouse` là code prefix)", async () => {
    const { get } = setup(
      READER,
      () => workQueueFixture,
      true,
      <AssistantShiftSummary prefix="HCM" />,
    );
    expect(await screen.findByRole("region", { name: "Tóm tắt đầu ca — kho HCM" })).toBeVisible();
    const call = get.mock.calls.find(([url]) => url === ASSISTANT_API.workQueue);
    expect(call?.[1]).toMatchObject({ params: { warehouse: "HCM" } });
  });

  it("404 WAREHOUSE_NOT_FOUND → khối tự ẩn", async () => {
    const { get } = setup(
      READER,
      () => {
        throw new ApiError(404, "WAREHOUSE_NOT_FOUND", "Warehouse not found");
      },
      true,
      <AssistantShiftSummary prefix="XYZ" />,
    );
    await waitFor(() => {
      expect(assistantCalls(get)).toBe(1);
      expect(screen.queryByLabelText("Đang tải việc cần xử lý")).not.toBeInTheDocument();
    });
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("cờ tắt: không có cả khung bọc, không lệnh mạng", async () => {
    const { get } = setup(
      READER,
      () => workQueueFixture,
      false,
      <AssistantShiftSummary prefix="HCM" />,
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(document.querySelector(".surface-soft")).toBeNull();
    expect(assistantCalls(get)).toBe(0);
  });
});
