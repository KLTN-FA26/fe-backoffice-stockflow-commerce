/**
 * Khe trợ lý của màn hội thoại và "Đưa vào ô nhập" (kế hoạch v2 FE-5, §1b): màn hội thoại đưa ra khe tuỳ chọn, Composer
 * nhận `insertRequest` tuỳ chọn. Khe ở đây là component giả — nội dung thật của trợ lý test ở `features/assistant`.
 */
import { useState } from "react";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CHAT_COMPOSER_LABELS } from "@/constants";
import { mockApi, renderScreen } from "@/test/api-screen";

import { ChatThread } from "..";
import {
  CONVERSATION_ID,
  CUSTOMER_ID,
  conversation,
  customerText,
  messagePage,
  overview,
} from "../__fixtures__/chat";
import { Composer } from "../components/composer/Composer";

import type { ChatAssistantSlot, ComposerInsertRequest } from "../assistant-slot";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

// Composer drafts live in localStorage (D12.4): never carry one into the next test
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const BASE = `/chat/conversations/${CONVERSATION_ID}`;
const ME = "u-test";

function mockConversation(assignedAgentId: string) {
  return mockApi("SALES_STAFF", {
    get: {
      [BASE]: () => ({ ...conversation, assignedAgentId }),
      [`${BASE}/messages`]: () => messagePage([customerText]),
      [`/chat/customers/${CUSTOMER_ID}/overview`]: () => overview,
    },
  });
}

const slot = vi.fn<ChatAssistantSlot>(({ canInsert, onInsert }) => (
  <button type="button" onClick={() => onInsert("Dạ em gửi lịch giao ạ")}>
    {canInsert ? "Chèn thử" : "Không chèn được"}
  </button>
));

describe("ChatThread — khe trợ lý", () => {
  it("khe nhận conversationId + canInsert; 'Đưa vào ô nhập' chèn vào ô trả lời khách, không tự gửi", async () => {
    const { post } = mockConversation(ME);
    renderScreen(<ChatThread id={CONVERSATION_ID} assistantSlot={slot} />, "SALES_STAFF");
    const insert = await screen.findByRole("button", { name: "Chèn thử" });
    expect(slot).toHaveBeenCalledWith(
      expect.objectContaining({ conversationId: CONVERSATION_ID, canInsert: true }),
    );
    // Đang ở ghi chú nội bộ → chèn chuyển về trả lời khách
    await userEvent.click(screen.getByRole("radio", { name: "Ghi chú nội bộ" }));
    await userEvent.click(insert);
    const reply = await screen.findByLabelText(CHAT_COMPOSER_LABELS.replyField);
    expect(reply).toHaveValue("Dạ em gửi lịch giao ạ");
    // Sửa rồi chèn lại: mỗi lần bấm là một yêu cầu mới → thay chữ
    await userEvent.type(reply, " nhé");
    await userEvent.click(insert);
    await waitFor(() => expect(reply).toHaveValue("Dạ em gửi lịch giao ạ"));
    expect(post).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: CHAT_COMPOSER_LABELS.sendReply })).toBeEnabled();
  });

  it("không phụ trách (chỉ ghi chú nội bộ) → canInsert false", async () => {
    mockConversation("someone-else");
    renderScreen(<ChatThread id={CONVERSATION_ID} assistantSlot={slot} />, "SALES_STAFF");
    expect(await screen.findByRole("button", { name: "Không chèn được" })).toBeInTheDocument();
  });
});

/** Màn giả giữ `insertRequest` như `ChatThread`, để thử Composer với yêu cầu cùng / khác `id`. */
function Harness({ canReply = true }: { canReply?: boolean }) {
  const [request, setRequest] = useState<ComposerInsertRequest | null>(null);
  const [, setTick] = useState(0);
  return (
    <>
      <button type="button" onClick={() => setRequest({ id: "r-1", text: "Bản nháp một" })}>
        yêu cầu 1
      </button>
      <button type="button" onClick={() => setRequest({ id: "r-1", text: "Chữ khác cùng id" })}>
        cùng id
      </button>
      <button type="button" onClick={() => setTick((tick) => tick + 1)}>
        vẽ lại
      </button>
      <Composer
        conversationId={CONVERSATION_ID}
        canReply={canReply}
        canNote
        insertRequest={request}
      />
    </>
  );
}

describe("Composer — insertRequest", () => {
  it("id mới chèn chữ; cùng id (vẽ lại hoặc chữ khác) không chèn lại; không tự gửi", async () => {
    const { post } = mockApi("SALES_STAFF");
    renderScreen(<Harness />, "SALES_STAFF");
    const reply = screen.getByLabelText(CHAT_COMPOSER_LABELS.replyField);
    expect(reply).toHaveValue("");
    await userEvent.click(screen.getByRole("button", { name: "yêu cầu 1" }));
    expect(reply).toHaveValue("Bản nháp một");
    await userEvent.type(reply, " đã sửa");
    await userEvent.click(screen.getByRole("button", { name: "vẽ lại" }));
    await userEvent.click(screen.getByRole("button", { name: "cùng id" }));
    expect(reply).toHaveValue("Bản nháp một đã sửa");
    expect(post).not.toHaveBeenCalled();
  });

  it("không có insertRequest → ô soạn rỗng như cũ", () => {
    mockApi("SALES_STAFF");
    renderScreen(<Composer conversationId={CONVERSATION_ID} canReply canNote />, "SALES_STAFF");
    expect(screen.getByLabelText(CHAT_COMPOSER_LABELS.replyField)).toHaveValue("");
  });

  it("không được trả lời khách → không chèn vào ghi chú nội bộ", async () => {
    mockApi("SALES_STAFF");
    renderScreen(<Harness canReply={false} />, "SALES_STAFF");
    await userEvent.click(screen.getByRole("button", { name: "yêu cầu 1" }));
    expect(screen.getByLabelText(CHAT_COMPOSER_LABELS.noteField)).toHaveValue("");
  });
});
