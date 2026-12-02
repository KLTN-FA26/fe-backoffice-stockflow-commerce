/**
 * Chỗ ghép màn hội thoại với trợ lý (kế hoạch v2 FE-5): nháp gắn với MỘT hội thoại — đổi sang hội thoại khác trên cùng
 * màn thì không còn nháp cũ (tránh "Đưa vào ô nhập" nhầm nháp của khách khác).
 */
import { useState } from "react";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API } from "@/constants/assistant";
import { mockApi, renderScreen } from "@/test/api-screen";
import { draftFixture } from "@/features/assistant/__fixtures__/contract";
import {
  CONVERSATION_ID,
  CUSTOMER_ID,
  conversation,
  customerText,
  messagePage,
  overview,
} from "@/features/chat/__fixtures__/chat";
import { AssistantUiProvider } from "@/providers/assistant-ui";

import { ChatConversationWithAssistant } from "./ChatConversationWithAssistant";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const OTHER = "c4a70000-0000-4000-8000-0000000000b2";
const routesOf = (id: string) => ({
  [`/chat/conversations/${id}`]: () => ({ ...conversation, id, assignedAgentId: "u-test" }),
  [`/chat/conversations/${id}/messages`]: () => messagePage([customerText]),
});

function Harness() {
  const [id, setId] = useState(CONVERSATION_ID);
  return (
    <AssistantUiProvider value>
      <button type="button" onClick={() => setId(OTHER)}>
        đổi hội thoại
      </button>
      <ChatConversationWithAssistant id={id} />
    </AssistantUiProvider>
  );
}

const sameKeyErrors = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.filter((call) => call.some((arg) => String(arg).includes("same key"))).length;

describe("ChatConversationWithAssistant", () => {
  it.each([true, false])(
    "cờ %s: khe đứng cạnh MessageList (key = id hội thoại) không gây trùng key",
    async (flag) => {
      const errors = vi.spyOn(console, "error");
      mockApi(
        "SALES_STAFF",
        {
          get: {
            ...routesOf(CONVERSATION_ID),
            [`/chat/customers/${CUSTOMER_ID}/overview`]: () => overview,
          },
        },
        { extra: ["chat-conversations:READ"] },
      );
      renderScreen(
        <AssistantUiProvider value={flag}>
          <ChatConversationWithAssistant id={CONVERSATION_ID} />
        </AssistantUiProvider>,
        "SALES_STAFF",
      );
      await screen.findByText(customerText.body);
      expect(sameKeyErrors(errors)).toBe(0);
    },
  );

  it("đổi hội thoại → nháp của hội thoại trước không còn", async () => {
    mockApi(
      "SALES_STAFF",
      {
        get: {
          ...routesOf(CONVERSATION_ID),
          ...routesOf(OTHER),
          [`/chat/customers/${CUSTOMER_ID}/overview`]: () => overview,
        },
        post: {
          [ASSISTANT_API.replyDraft(CONVERSATION_ID)]: () => ({
            draft: draftFixture,
            orderNumbers: [],
            language: "vi",
          }),
        },
      },
      { extra: ["chat-conversations:READ"] },
    );
    renderScreen(<Harness />, "SALES_STAFF");
    await userEvent.click(await screen.findByRole("button", { name: "Soạn trả lời" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: /Soạn nháp/ }));
    expect(await within(dialog).findByLabelText("Nội dung nháp")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Đóng" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole("button", { name: "đổi hội thoại" }));
    await userEvent.click(await screen.findByRole("button", { name: "Soạn trả lời" }));
    const next = await screen.findByRole("dialog");
    expect(within(next).queryByLabelText("Nội dung nháp")).not.toBeInTheDocument();
    expect(within(next).getByRole("button", { name: /Soạn nháp/ })).toBeInTheDocument();
  });
});
