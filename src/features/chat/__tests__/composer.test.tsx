import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CHAT_PERMISSIONS } from "@/constants";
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
import { chatDraftKey } from "../components/composer/use-composer-draft";

import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const ME = "u-test";
const BASE = `/chat/conversations/${CONVERSATION_ID}`;

function renderThread(
  over: Record<string, unknown> = {},
  post: Record<string, (params: unknown, body?: unknown) => unknown> = {},
  extra: readonly PermissionCode[] = [],
) {
  const api = mockApi(
    "SALES_STAFF",
    {
      get: {
        [BASE]: () => ({ ...conversation, assignedAgentId: ME, ...over }),
        [`${BASE}/messages`]: () => messagePage([customerText]),
        [`${BASE}/events`]: () => [],
        [`/chat/customers/${CUSTOMER_ID}/overview`]: () => overview,
      },
      post,
    },
    { extra },
  );
  const view = renderScreen(<ChatThread id={CONVERSATION_ID} />, "SALES_STAFF");
  return { api, view };
}

describe("composer — modes and shortcuts (D12.4)", () => {
  it("N switches to the note (the whole card turns amber, 'Lưu ghi chú'); R back to the reply", async () => {
    renderThread();
    const reply = await screen.findByLabelText("Tin nhắn cho khách");
    reply.blur();
    fireEvent.keyDown(document.body, { key: "n" });
    const note = await screen.findByLabelText("Ghi chú nội bộ");
    expect(note.closest("div.overflow-hidden")?.className).toMatch(/bg-warning\/10/);
    expect(screen.getByRole("button", { name: "Lưu ghi chú" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Gửi cho khách" })).not.toBeInTheDocument();
    note.blur();
    fireEvent.keyDown(document.body, { key: "r" });
    expect(await screen.findByLabelText("Tin nhắn cho khách")).toBeInTheDocument();
  });

  it("typing 'n' inside the field types, it does not switch the mode", async () => {
    renderThread();
    await userEvent.type(await screen.findByLabelText("Tin nhắn cho khách"), "anh nhé");
    expect(screen.getByLabelText("Tin nhắn cho khách")).toHaveValue("anh nhé");
  });

  it("Ctrl+Enter sends the reply", async () => {
    const { api } = renderThread(
      {},
      { [`${BASE}/messages`]: () => ({ ...customerText, id: "m-new" }) },
    );
    const field = await screen.findByLabelText("Tin nhắn cho khách");
    await userEvent.type(field, "Dạ em gửi ạ");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${BASE}/messages`, {
        text: "Dạ em gửi ạ",
        clientMessageId: expect.any(String),
      }),
    );
  });

  it("a retry after an error reuses the clientMessageId; an edit after the error gets a new one", async () => {
    let calls = 0;
    const { api } = renderThread(
      {},
      {
        [`${BASE}/messages`]: () => {
          calls += 1;
          if (calls < 3) throw new Error("network");
          return { ...customerText, id: "m-new" };
        },
      },
    );
    const sentIds = () =>
      api.post.mock.calls
        .filter(([url]) => url === `${BASE}/messages`)
        .map(([, body]) => (body as { clientMessageId: string }).clientMessageId);
    const field = await screen.findByLabelText("Tin nhắn cho khách");
    await userEvent.type(field, "Dạ em gửi");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() => expect(sentIds()).toHaveLength(1));
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() => expect(sentIds()).toHaveLength(2));
    expect(sentIds()[1]).toBe(sentIds()[0]);
    await userEvent.type(field, " ạ");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() => expect(sentIds()).toHaveLength(3));
    expect(sentIds()[2]).not.toBe(sentIds()[0]);
    expect(api.post).toHaveBeenLastCalledWith(`${BASE}/messages`, {
      text: "Dạ em gửi ạ",
      clientMessageId: sentIds()[2],
    });
  });

  it("the reply and the note carry their own clientMessageId", async () => {
    const { api } = renderThread(
      {},
      {
        [`${BASE}/messages`]: () => {
          throw new Error("network");
        },
        [`${BASE}/notes`]: () => ({ ...customerText, id: "n-new", kind: "NOTE" }),
      },
    );
    await userEvent.type(await screen.findByLabelText("Tin nhắn cho khách"), "trả lời");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    await userEvent.click(screen.getByRole("radio", { name: "Ghi chú nội bộ" }));
    await userEvent.type(screen.getByLabelText("Ghi chú nội bộ"), "ghi chú");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const [[, reply], [, note]] = api.post.mock.calls;
    expect((note as { clientMessageId: string }).clientMessageId).not.toBe(
      (reply as { clientMessageId: string }).clientMessageId,
    );
  });

  it("drafts are kept per mode and survive leaving the thread", async () => {
    const { view } = renderThread();
    await userEvent.type(await screen.findByLabelText("Tin nhắn cho khách"), "nháp trả lời");
    await userEvent.click(screen.getByRole("radio", { name: "Ghi chú nội bộ" }));
    await userEvent.type(screen.getByLabelText("Ghi chú nội bộ"), "nháp ghi chú");
    await waitFor(() =>
      expect(JSON.parse(localStorage.getItem(chatDraftKey(CONVERSATION_ID)) ?? "{}")).toEqual({
        reply: "nháp trả lời",
        note: "nháp ghi chú",
      }),
    );
    view.unmount();
    renderThread();
    expect(await screen.findByLabelText("Tin nhắn cho khách")).toHaveValue("nháp trả lời");
  });
});

describe("composer — who may reply (D6.3)", () => {
  const SUPERVISOR = [CHAT_PERMISSIONS.supervise, CHAT_PERMISSIONS.superviseRead];

  it("a supervisor off target: no reply mode, 'Tiếp quản' assigns the conversation to them", async () => {
    const { api } = renderThread(
      {
        assignedAgentId: "someone-else",
        assignedAgentName: "Sale B",
        canReply: false,
        canTakeOver: true,
      },
      { [`${BASE}/assignment`]: () => ({ ...conversation, assignedAgentId: ME }) },
      SUPERVISOR,
    );
    expect(await screen.findByLabelText("Ghi chú nội bộ")).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Trả lời khách" })).not.toBeInTheDocument();
    expect(screen.getByText(/Tiếp quản để trả lời khách/)).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("button", { name: "Tiếp quản" })[0] as HTMLElement);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${BASE}/assignment`, { agentId: ME }),
    );
  });

  it("a merged conversation: no composer, a link to the target", async () => {
    renderThread({ status: "CLOSED", mergedIntoId: "target-1" });
    expect(
      await screen.findByText("Hội thoại này đã được gộp vào hội thoại khác."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mở hội thoại đích" })).toHaveAttribute(
      "href",
      "/admin/chat/target-1",
    );
    expect(screen.queryByLabelText("Ghi chú nội bộ")).not.toBeInTheDocument();
  });
});
