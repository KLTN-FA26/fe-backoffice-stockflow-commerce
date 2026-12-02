import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API, ASSISTANT_PERMISSIONS as P } from "@/constants/assistant";
import { ASSISTANT_CHAT_LABELS as L } from "@/constants/labels-assistant-chat";

import { ApiError } from "@/lib/api/error";

import { mockAssistantApi, renderAssistant } from "../../__fixtures__/render";
import {
  answerFixture,
  capabilitiesFixture,
  conversationPageFixture,
  todayFixture,
  transcriptFixture,
} from "../../__fixtures__/contract";
import { answerDto } from "../../schemas-chat";
import { AssistantLauncher } from "./AssistantLauncher";

import type { StreamAsk } from "../send";

const conv = conversationPageFixture.items[0];

function setup(transcript: unknown[]) {
  return mockAssistantApi([P.conversationsRead, P.conversationsCreate], {
    get: {
      [ASSISTANT_API.capabilities]: () => capabilitiesFixture,
      [ASSISTANT_API.today]: () => todayFixture,
      [ASSISTANT_API.conversations]: () => conversationPageFixture,
      [ASSISTANT_API.messages(conv.id)]: () => transcript,
    },
    post: {
      [ASSISTANT_API.conversations]: () => conv,
      [ASSISTANT_API.messages(conv.id)]: () => answerFixture,
    },
  });
}

async function ask(text: string) {
  await userEvent.click(await screen.findByRole("button", { name: L.launcher }));
  await userEvent.type(await screen.findByRole("textbox", { name: L.composer.label }), text);
  await userEvent.click(screen.getByRole("button", { name: L.composer.send }));
}

afterEach(() => vi.restoreAllMocks());

// Gõ phím + mở drawer chậm khi máy tải nặng: nới thời gian chờ cho cả file
vi.setConfig({ testTimeout: 15_000 });

describe("Khung chat — stream", () => {
  it("câu trả lời qua stream hiện ngay cả khi lịch sử chưa có (route stream mock)", async () => {
    const { post } = setup([]);
    const streamed = answerDto.parse({
      ...answerFixture,
      messageId: "018f0000-0000-7000-8000-000000000555",
      answer: "Bản mock trả lời qua stream.",
    });
    const streamAsk = vi.fn<StreamAsk>(async (_id, _text, { onTool }) => {
      onTool?.({ tool: "findOrders", outcome: "OK" });
      return streamed;
    });
    renderAssistant(<AssistantLauncher streamAsk={streamAsk} />);
    await ask("Đơn nào đang bị giữ?");
    expect(
      await screen.findByText("Bản mock trả lời qua stream.", undefined, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByText("Đơn nào đang bị giữ?")).toBeInTheDocument();
    expect(streamAsk).toHaveBeenCalledTimes(1);
    expect(post.mock.calls.some(([url]) => url === ASSISTANT_API.messages(conv.id))).toBe(false);
  });

  it("đã nhận một phần chữ rồi stream đứt → quay về lệnh thường, câu đầy đủ THAY phần chữ, không nhân đôi", async () => {
    const { post } = setup(transcriptFixture);
    const streamAsk = vi.fn<StreamAsk>(async (_id, _text, { onText }) => {
      onText?.("Kho HCM còn… (dở dang)");
      throw new ApiError(0, "NETWORK_ERROR", "network");
    });
    renderAssistant(<AssistantLauncher streamAsk={streamAsk} />);
    await ask("Còn bao nhiêu CUP-A?");
    await waitFor(() =>
      expect(post.mock.calls.some(([url]) => url === ASSISTANT_API.messages(conv.id))).toBe(true),
    );
    await waitFor(() => expect(screen.getAllByText("Kho HCM còn 10.")).toHaveLength(1), {
      timeout: 5000,
    });
    expect(screen.queryByText("Kho HCM còn… (dở dang)")).toBeNull();
  });
});
