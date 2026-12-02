import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API, ASSISTANT_PERMISSIONS } from "@/constants/assistant";

import { ApiError } from "@/lib/api/error";

import { chatSummaryFixture, draftFixture } from "../../../__fixtures__/contract";
import { assistantCalls, mockAssistantApi, renderAssistant } from "../../../__fixtures__/render";
import { ChatAssistantTools } from "../chat/ChatAssistantTools";

import type { PermissionCode } from "@/lib/auth/me-permissions";

afterEach(() => vi.restoreAllMocks());

const CONVERSATION = "018f0000-0000-7000-8000-000000000070";
const REPLY = ASSISTANT_API.replyDraft(CONVERSATION);
const SUMMARY = ASSISTANT_API.chatSummary(CONVERSATION);
const SALES: PermissionCode[] = [ASSISTANT_PERMISSIONS.chatDrafts];
const replyDraft = { draft: draftFixture, orderNumbers: [], language: "vi" };

function setup({
  permissions = SALES,
  flag = true,
  canInsert = true,
  reply = () => replyDraft,
  summary = () => chatSummaryFixture,
}: {
  permissions?: readonly PermissionCode[];
  flag?: boolean;
  canInsert?: boolean;
  reply?: (params: unknown, body?: unknown) => unknown;
  summary?: () => unknown;
} = {}) {
  const onInsert = vi.fn();
  const spy = mockAssistantApi(permissions, { post: { [REPLY]: reply, [SUMMARY]: summary } });
  renderAssistant(
    <ChatAssistantTools conversationId={CONVERSATION} canInsert={canInsert} onInsert={onInsert} />,
    { flag },
  );
  return { ...spy, onInsert };
}

describe("ChatAssistantTools (contract §1.2, §1.3)", () => {
  it("Soạn trả lời: gửi hướng dẫn, 'Đưa vào ô nhập' trả chữ đang sửa rồi đóng hộp", async () => {
    const { post, onInsert } = setup();
    await userEvent.click(await screen.findByRole("button", { name: "Soạn trả lời" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(
      within(dialog).getByLabelText("Hướng dẫn cho trợ lý (không bắt buộc)"),
      "nhắc ký hợp đồng",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: /Soạn nháp/ }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(REPLY, { instruction: "nhắc ký hợp đồng" }),
    );
    const box = await within(dialog).findByLabelText("Nội dung nháp");
    await userEvent.type(box, " Cảm ơn.");
    await userEvent.click(within(dialog).getByRole("button", { name: "Đưa vào ô nhập" }));
    expect(onInsert).toHaveBeenCalledWith(`${draftFixture.text} Cảm ơn.`);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(within(dialog).queryByRole("button", { name: /gửi/i })).not.toBeInTheDocument();
  });

  it("hướng dẫn > 300 ký tự → báo ngay, khoá nút soạn", async () => {
    const { post } = setup();
    await userEvent.click(await screen.findByRole("button", { name: "Soạn trả lời" }));
    const dialog = await screen.findByRole("dialog");
    const field = within(dialog).getByLabelText("Hướng dẫn cho trợ lý (không bắt buộc)");
    await userEvent.click(field);
    await userEvent.paste("a".repeat(301));
    expect(within(dialog).getByText("Hướng dẫn tối đa 300 ký tự")).toHaveAttribute(
      "aria-live",
      "polite",
    );
    expect(within(dialog).getByRole("button", { name: /Soạn nháp/ })).toBeDisabled();
    expect(assistantCalls(post)).toBe(0);
  });

  it("không được trả lời khách → không có 'Đưa vào ô nhập'", async () => {
    setup({ canInsert: false });
    await userEvent.click(await screen.findByRole("button", { name: "Soạn trả lời" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: /Soạn nháp/ }));
    await within(dialog).findByLabelText("Nội dung nháp");
    expect(
      within(dialog).queryByRole("button", { name: "Đưa vào ô nhập" }),
    ).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Sao chép" })).toBeInTheDocument();
  });

  it("Tóm tắt: tự soạn khi mở, ba danh sách, không có 'Đưa vào ô nhập' (tóm tắt có ghi chú nội bộ)", async () => {
    const { post } = setup();
    await userEvent.click(await screen.findByRole("button", { name: "Tóm tắt" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByRole("list", { name: "Khách hỏi gì" })).toHaveTextContent(
      "Khi nào giao đợt 1?",
    );
    expect(within(dialog).getByRole("list", { name: "Đã hứa gì" })).toHaveTextContent(
      "Báo lịch giao trước thứ Sáu",
    );
    expect(within(dialog).getByRole("heading", { name: "Còn bỏ ngỏ" })).toBeInTheDocument();
    expect(within(dialog).getByText("Không có")).toBeInTheDocument();
    expect(
      within(dialog).queryByRole("button", { name: "Đưa vào ô nhập" }),
    ).not.toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(SUMMARY);
  });

  it("503 ASSISTANT_UNAVAILABLE → lỗi trong hộp; đóng hộp thì hai nút khoá kèm 'Trợ lý đang tắt'", async () => {
    setup({
      summary: () => {
        throw new ApiError(503, "ASSISTANT_UNAVAILABLE", "off");
      },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Tóm tắt" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Trợ lý đang tắt");
    await userEvent.click(within(dialog).getByRole("button", { name: "Đóng" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Soạn trả lời" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Tóm tắt" })).toBeDisabled();
    expect(screen.getByLabelText("Tóm tắt: Trợ lý đang tắt")).toBeInTheDocument();
  });

  it.each<[string, PermissionCode[], boolean]>([
    ["Kho (không có chat-conversations:READ)", ["inventory-stock-packages:READ"], false],
    ["Kế toán", ["payment-installments:READ"], false],
    ["Sale", SALES, true],
  ])("phân quyền: %s → nút hiện = %s", async (_name, permissions, visible) => {
    const { get } = setup({ permissions });
    await waitFor(() => expect(get).toHaveBeenCalled());
    if (visible)
      expect(await screen.findByRole("group", { name: "Trợ lý soạn tin" })).toBeVisible();
    else
      await waitFor(() =>
        expect(screen.queryByRole("group", { name: "Trợ lý soạn tin" })).not.toBeInTheDocument(),
      );
  });

  it("cờ tắt: không render, không lệnh mạng", async () => {
    const { get, post } = setup({ flag: false });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("group", { name: "Trợ lý soạn tin" })).not.toBeInTheDocument();
    expect(assistantCalls(get) + assistantCalls(post)).toBe(0);
  });
});
