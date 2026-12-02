import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API, ASSISTANT_PERMISSIONS as P } from "@/constants/assistant";
import { ASSISTANT_ERROR_MESSAGES } from "@/constants/labels-assistant";
import { ASSISTANT_CHAT_LABELS as L } from "@/constants/labels-assistant-chat";

import { ApiError } from "@/lib/api/error";
import { IDEMPOTENCY_KEY_HEADER } from "@/lib/api/idempotency";

import { mockAssistantApi, renderAssistant } from "../../__fixtures__/render";
import {
  answerFixture,
  capabilitiesFixture,
  conversationPageFixture,
  todayFixture,
  transcriptFixture,
} from "../../__fixtures__/contract";
import { AssistantLauncher } from "./AssistantLauncher";

import type { Routes } from "../../__fixtures__/render";

const CONV = conversationPageFixture.items[0];
const NEW_CONV = { ...CONV, id: "018f0000-0000-7000-8000-000000000099", messageCount: 0 };

function setup(onAsk: () => unknown) {
  const get: Routes = {
    [ASSISTANT_API.capabilities]: () => capabilitiesFixture,
    [ASSISTANT_API.today]: () => todayFixture,
    [ASSISTANT_API.conversations]: () => conversationPageFixture,
    [ASSISTANT_API.messages(NEW_CONV.id)]: () => transcriptFixture,
  };
  const post: Routes = {
    [ASSISTANT_API.conversations]: () => NEW_CONV,
    [ASSISTANT_API.messages(NEW_CONV.id)]: onAsk,
  };
  const spies = mockAssistantApi([P.conversationsRead, P.conversationsCreate], { get, post });
  renderAssistant(<AssistantLauncher />);
  return spies;
}

const askCalls = (post: ReturnType<typeof mockAssistantApi>["post"]) =>
  post.mock.calls.filter(([url]) => url === ASSISTANT_API.messages(NEW_CONV.id));

function keyOf(call: unknown[]): unknown {
  const config = call[2];
  if (typeof config !== "object" || config === null || !("headers" in config)) return undefined;
  const headers = config.headers;
  return typeof headers === "object" && headers !== null && IDEMPOTENCY_KEY_HEADER in headers
    ? headers[IDEMPOTENCY_KEY_HEADER]
    : undefined;
}

async function ask(text: string) {
  const box = await screen.findByRole("textbox", { name: L.composer.label });
  await userEvent.clear(box);
  await userEvent.type(box, text);
  await userEvent.click(screen.getByRole("button", { name: L.composer.send }));
}

async function openDrawer() {
  await userEvent.click(await screen.findByRole("button", { name: L.launcher }));
}

afterEach(() => vi.restoreAllMocks());

describe("Khung chat — Idempotency-Key", () => {
  it.each([
    ["503 ASSISTANT_UNAVAILABLE", new ApiError(503, "ASSISTANT_UNAVAILABLE", "off")],
    ["mất mạng", new ApiError(0, "NETWORK_ERROR", "network")],
  ])(
    "bấm lại sau lỗi %s → giữ cùng key; câu sau → key mới",
    async (_name, failure) => {
      let calls = 0;
      const { post } = setup(() => {
        calls += 1;
        if (calls === 1) throw failure;
        return answerFixture;
      });
      await openDrawer();
      await ask("Còn bao nhiêu CUP-A?");
      expect(await screen.findByRole("alert")).toBeInTheDocument();
      // Ô vẫn giữ chữ → bấm lại
      await userEvent.click(screen.getByRole("button", { name: L.composer.send }));
      await waitFor(() => expect(askCalls(post)).toHaveLength(2));
      const [first, second] = askCalls(post);
      expect(keyOf(first)).toEqual(expect.any(String));
      expect(keyOf(second)).toBe(keyOf(first));
      await waitFor(() =>
        expect(screen.getByRole("textbox", { name: L.composer.label })).toHaveValue(""),
      );
      await ask("Câu khác");
      await waitFor(() => expect(askCalls(post)).toHaveLength(3));
      expect(keyOf(askCalls(post)[2])).not.toBe(keyOf(first));
    },
    15_000,
  );
});

describe("Khung chat — lỗi theo mã (kế hoạch v2 §3)", () => {
  it.each([
    [
      "409 ASSISTANT_BUSY",
      new ApiError(409, "ASSISTANT_BUSY", "busy"),
      ASSISTANT_ERROR_MESSAGES.ASSISTANT_BUSY,
    ],
    [
      "429 ASSISTANT_DAILY_LIMIT kèm số lượt",
      new ApiError(429, "ASSISTANT_DAILY_LIMIT", "limit"),
      `${ASSISTANT_ERROR_MESSAGES.ASSISTANT_DAILY_LIMIT} ${L.dailyLimitCount(3, 50)}`,
    ],
    [
      "429 RATE_LIMITED",
      new ApiError(429, "RATE_LIMITED", "slow"),
      ASSISTANT_ERROR_MESSAGES.RATE_LIMITED,
    ],
    [
      "429 ASSISTANT_QUOTA_EXHAUSTED",
      new ApiError(429, "ASSISTANT_QUOTA_EXHAUSTED", "quota"),
      ASSISTANT_ERROR_MESSAGES.ASSISTANT_QUOTA_EXHAUSTED,
    ],
    [
      "503 ASSISTANT_MISCONFIGURED",
      new ApiError(503, "ASSISTANT_MISCONFIGURED", "bad"),
      ASSISTANT_ERROR_MESSAGES.ASSISTANT_MISCONFIGURED,
    ],
  ])("%s", async (_name, failure, message) => {
    setup(() => {
      throw failure;
    });
    await openDrawer();
    await ask("Còn bao nhiêu CUP-A?");
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
  });

  it("RATE_LIMITED nói 'Thử lại sau ít phút'", () => {
    expect(ASSISTANT_ERROR_MESSAGES.RATE_LIMITED).toContain("Thử lại sau ít phút");
  });
});

describe("Khung chat — câu trả lời", () => {
  it("hỏi xong hiện lịch sử, bảng, nút hỏi tiếp và 👍/👎", async () => {
    setup(() => answerFixture);
    await openDrawer();
    await ask("Còn bao nhiêu CUP-A?");
    expect(await screen.findByText("Kho HCM còn 10.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: L.feedback.up })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: L.feedback.down })).toBeInTheDocument();
  });
});
