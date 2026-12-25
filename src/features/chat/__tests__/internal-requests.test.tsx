import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";

import { InternalRequestScreen, InternalRequestsScreen } from "..";
import { InternalRequestsBar } from "../components/thread/InternalRequestsBar";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const ID = "e1e1e1e1-0000-4000-8000-000000000001";
const URL = `/chat/internal-requests/${ID}`;
const request = {
  id: ID,
  conversationId: "c-1",
  customerId: "cust-1",
  customerCode: "KH-0101",
  customerName: "Công ty TNHH Căn Tin Văn Phòng Xanh",
  context: { kind: "ORDER", refId: "o-1", label: "SO-20261030-700085" },
  askedBy: { userId: "s-1", name: "Phan Thị Ngọc" },
  assignee: { userId: "u-test", name: "Bùi Thu Hà" },
  question: "Khách còn đợt 2 quá hạn — giao trước một phần có cần thu đợt này trước không?",
  status: "OPEN",
  askedAt: "2026-12-02T02:00:00Z",
  canAnswer: true,
  canWithdraw: false,
  canOpenConversation: false,
};

describe("câu hỏi nội bộ — dải trên khung chat của người hỏi (§4.2)", () => {
  it.each([
    ["vừa gửi xong thì nói 'vừa hỏi', không nói 'chờ vừa xong'", 10_000, /· vừa hỏi$/],
    ["chờ từ một phút trở lên thì nói đã chờ bao lâu", 5 * 60_000 + 5_000, /· chờ 5 phút$/],
  ])("%s", async (_name, ago, text) => {
    const asked = { ...request, askedAt: new Date(Date.now() - ago).toISOString() };
    mockApi("SALES_STAFF", {
      get: { "/chat/conversations/c-1/internal-requests": () => [asked] },
    });
    renderScreen(<InternalRequestsBar conversationId="c-1" enabled />, "SALES_STAFF");
    expect(await screen.findByTitle(request.question)).toHaveTextContent(text);
  });
});

describe("câu hỏi nội bộ — người được hỏi (D4, 16 BR-16)", () => {
  it("an accountant (no chat read) lists the questions asked of them and by them, the 'Tất cả' tab first and selected", async () => {
    const api = mockApi("ACCOUNTANT", {
      get: { "/chat/internal-requests": () => bePage([request]) },
    });
    renderScreen(<InternalRequestsScreen />, "ACCOUNTANT");
    expect(await screen.findByRole("link", { name: /Khách còn đợt 2 quá hạn/ })).toHaveAttribute(
      "href",
      `/admin/chat/requests/${ID}`,
    );
    expect(screen.getByText("KH-0101")).toBeInTheDocument();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Tất cả",
      "Hỏi tôi",
      "Tôi đã hỏi",
    ]);
    expect(screen.getByRole("tab", { name: "Tất cả" })).toHaveAttribute("aria-selected", "true");
    const first = api.get.mock.calls.find(([url]) => url === "/chat/internal-requests");
    expect((first?.[1] as { params: { side: string } }).params.side).toBe("ALL");
    // Both sides on one list: who asked and who was asked
    expect(screen.getByRole("columnheader", { name: "Người hỏi" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Người được hỏi" })).toBeInTheDocument();
  });

  it("the 'Hỏi tôi' and 'Tôi đã hỏi' tabs ask the back end for their own side", async () => {
    const api = mockApi("ACCOUNTANT", {
      get: { "/chat/internal-requests": () => bePage([request]) },
    });
    renderScreen(<InternalRequestsScreen />, "ACCOUNTANT");
    await screen.findByText("KH-0101");
    const sides = () =>
      api.get.mock.calls
        .filter(([url]) => url === "/chat/internal-requests")
        .map(([, config]) => (config as { params: { side: string } }).params.side);
    await userEvent.click(screen.getByRole("tab", { name: "Hỏi tôi" }));
    await waitFor(() => expect(sides().at(-1)).toBe("ASSIGNED"));
    await userEvent.click(screen.getByRole("tab", { name: "Tôi đã hỏi" }));
    await waitFor(() => expect(sides().at(-1)).toBe("ASKED"));
  });

  it("an accountant reads the question only and answers it; no conversation link without read", async () => {
    const api = mockApi("ACCOUNTANT", {
      get: { [URL]: () => request },
      post: {
        [`${URL}/answer`]: () => ({
          ...request,
          status: "ANSWERED",
          answer: "Thu trước 50%",
          answeredAt: "2026-12-03T02:00:00Z",
          canAnswer: false,
        }),
      },
    });
    renderScreen(<InternalRequestScreen id={ID} />, "ACCOUNTANT");
    expect(await screen.findByText(request.question)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Mở hội thoại" })).not.toBeInTheDocument();
    expect(screen.getByText(/không đọc hội thoại này/)).toBeInTheDocument();
    await userEvent.type(screen.getByRole("textbox", { name: /Câu trả lời/ }), "Thu trước 50%");
    await userEvent.click(screen.getByRole("button", { name: "Gửi câu trả lời" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${URL}/answer`, { text: "Thu trước 50%" }),
    );
  });

  it("409 CHAT_INTERNAL_REQUEST_CLOSED: the answer form says so", async () => {
    mockApi("ACCOUNTANT", {
      get: { [URL]: () => request },
      post: {
        [`${URL}/answer`]: () => {
          throw apiError(409, "CHAT_INTERNAL_REQUEST_CLOSED");
        },
      },
    });
    renderScreen(<InternalRequestScreen id={ID} />, "ACCOUNTANT");
    await userEvent.type(await screen.findByRole("textbox", { name: /Câu trả lời/ }), "Ok");
    await userEvent.click(screen.getByRole("button", { name: "Gửi câu trả lời" }));
    expect(
      await screen.findByText("Câu hỏi nội bộ này đã được trả lời hoặc đã rút."),
    ).toBeInTheDocument();
  });

  it("a reader of the conversation gets 'Mở hội thoại'", async () => {
    mockApi("SALES_STAFF", { get: { [URL]: () => ({ ...request, canOpenConversation: true }) } });
    renderScreen(<InternalRequestScreen id={ID} />, "SALES_STAFF");
    expect(await screen.findByRole("link", { name: "Mở hội thoại" })).toHaveAttribute(
      "href",
      "/admin/chat/c-1",
    );
  });
});
