import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API, ASSISTANT_PERMISSIONS as P } from "@/constants/assistant";
import { ASSISTANT_CHAT_LABELS as L } from "@/constants/labels-assistant-chat";

import { mockAssistantApi, renderAssistant } from "../../__fixtures__/render";
import {
  answerFixture,
  capabilitiesFixture,
  conversationPageFixture,
  todayFixture,
  transcriptFixture,
} from "../../__fixtures__/contract";
import { AssistantLauncher } from "./AssistantLauncher";

import type { StreamAsk } from "../send";

vi.mock("@/providers/app-providers", () => ({ useIsMock: () => true }));

afterEach(() => vi.restoreAllMocks());

describe("AssistantLauncher — chế độ mock", () => {
  it("không dùng stream dù có streamAsk: chỉ lệnh hỏi thường", async () => {
    const conv = conversationPageFixture.items[0];
    const { post } = mockAssistantApi([P.conversationsRead, P.conversationsCreate], {
      get: {
        [ASSISTANT_API.capabilities]: () => capabilitiesFixture,
        [ASSISTANT_API.today]: () => todayFixture,
        [ASSISTANT_API.conversations]: () => conversationPageFixture,
        [ASSISTANT_API.messages(conv.id)]: () => transcriptFixture,
      },
      post: {
        [ASSISTANT_API.conversations]: () => conv,
        [ASSISTANT_API.messages(conv.id)]: () => answerFixture,
      },
    });
    const streamAsk = vi.fn<StreamAsk>();
    renderAssistant(<AssistantLauncher streamAsk={streamAsk} />);
    await userEvent.click(await screen.findByRole("button", { name: L.launcher }));
    await userEvent.type(
      await screen.findByRole("textbox", { name: L.composer.label }),
      "Còn bao nhiêu CUP-A?",
    );
    await userEvent.click(screen.getByRole("button", { name: L.composer.send }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        ASSISTANT_API.messages(conv.id),
        { text: "Còn bao nhiêu CUP-A?" },
        expect.anything(),
      ),
    );
    expect(streamAsk).not.toHaveBeenCalled();
  });
});
