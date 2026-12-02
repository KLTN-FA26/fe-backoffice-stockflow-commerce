import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CHAT_ATTACHABLE_CONTEXTS, CHAT_CONTEXT_LABELS } from "@/constants";
import { mockApi, renderScreen } from "@/test/api-screen";
import { openComboboxList } from "@/test/combobox";

import { CONVERSATION_ID, conversation } from "../__fixtures__/chat";
import { AskInternalDialog } from "../components/dialogs/AskInternalDialog";
import { AttachContextDialog } from "../components/dialogs/AttachContextDialog";
import { EscalateDialog } from "../components/dialogs/EscalateDialog";
import { MergeDialog } from "../components/dialogs/MergeDialog";
import { SnoozeDialog } from "../components/dialogs/SnoozeDialog";
import { chatConversationSchema } from "../schemas";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
});

const BASE = `/chat/conversations/${CONVERSATION_ID}`;
const HA = "b1b1b1b1-0000-4000-8000-000000000001";
const QUAN = "b1b1b1b1-0000-4000-8000-000000000002";
const close = vi.fn();

describe("Chuyển quản lý (D6)", () => {
  it("names the preselected supervisor, needs a reason, posts targetUserId", async () => {
    const api = mockApi("SALES_STAFF", {
      get: {
        "/chat/supervisors": () => [
          { userId: HA, name: "Bùi Thu Hà", online: true },
          { userId: QUAN, name: "Đỗ Văn Quân", online: false },
        ],
      },
      post: { [`${BASE}/status`]: () => ({ ...conversation, status: "ESCALATED" }) },
    });
    renderScreen(
      <EscalateDialog conversationId={CONVERSATION_ID} open onOpenChange={close} />,
      "SALES_STAFF",
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByText("Bùi Thu Hà sẽ nhận và xử lý tiếp. Ghi rõ lý do."),
    ).toBeInTheDocument();
    const submit = within(dialog).getByRole("button", { name: "Chuyển quản lý" });
    expect(submit).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText(/Lý do/), "Giảm giá vượt hạn mức");
    await waitFor(() => expect(submit).toBeEnabled());
    await userEvent.click(submit);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${BASE}/status`, {
        status: "ESCALATED",
        reason: "Giảm giá vượt hạn mức",
        targetUserId: HA,
      }),
    );
  });

  it("no active supervisor: says so, nothing to submit", async () => {
    mockApi("SALES_STAFF", { get: { "/chat/supervisors": () => [] } });
    renderScreen(
      <EscalateDialog conversationId={CONVERSATION_ID} open onOpenChange={close} />,
      "SALES_STAFF",
    );
    expect(
      await screen.findByText("Chưa có người giám sát chat đang hoạt động."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Chuyển quản lý" })).toBeDisabled();
  });
});

describe("Hỏi bộ phận khác (D4)", () => {
  it("needs a named person; posts the question with wait=true", async () => {
    const api = mockApi("SALES_STAFF", {
      get: {
        "/chat/consultees": () => [
          { id: HA, name: "Bùi Thu Hà", roles: [{ code: "ACCOUNTANT", name: "Kế toán" }] },
        ],
      },
      post: {
        [`${BASE}/internal-requests`]: () => ({
          id: "r-1",
          conversationId: CONVERSATION_ID,
          customerId: conversation.customerId,
          askedBy: { userId: "u-test", name: "Test" },
          assignee: { userId: HA, name: "Bùi Thu Hà" },
          question: "Khách còn nợ đợt 2?",
          status: "OPEN",
          askedAt: "2026-12-03T01:00:00Z",
        }),
      },
    });
    renderScreen(
      <AskInternalDialog
        conversation={chatConversationSchema.parse(conversation)}
        open
        onOpenChange={close}
      />,
      "SALES_STAFF",
    );
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText(/Câu hỏi/), "Khách còn nợ đợt 2?");
    expect(within(dialog).getByRole("button", { name: "Gửi câu hỏi" })).toBeDisabled();
    await openComboboxList(userEvent, "Người được hỏi");
    await userEvent.click(await screen.findByRole("option", { name: /Bùi Thu Hà/ }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Gửi câu hỏi" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${BASE}/internal-requests`, {
        assigneeId: HA,
        question: "Khách còn nợ đợt 2?",
        wait: true,
      }),
    );
  });
});

describe("Nhắc tôi sau (D8)", () => {
  it("a custom time outside 5 minutes–30 days is refused before sending", async () => {
    mockApi("SALES_STAFF", {});
    renderScreen(
      <SnoozeDialog conversationId={CONVERSATION_ID} open onOpenChange={close} />,
      "SALES_STAFF",
    );
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Hẹn nhắc" })).toBeEnabled();
    await userEvent.click(within(dialog).getByRole("button", { name: /Chọn giờ/ }));
    await userEvent.type(
      within(dialog).getByRole("textbox", { name: /Giờ hẹn/ }),
      "01/01/2030 08:00",
    );
    expect(
      await within(dialog).findByText("Hẹn nhắc trong khoảng 5 phút đến 30 ngày.", {
        selector: "[role=alert]",
      }),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Hẹn nhắc" })).toBeDisabled();
  });

  it("a preset posts an instant", async () => {
    const api = mockApi("SALES_STAFF", {
      post: {
        [`${BASE}/snooze`]: () => ({ ...conversation, snoozedUntil: "2026-12-03T08:00:00Z" }),
      },
    });
    renderScreen(
      <SnoozeDialog conversationId={CONVERSATION_ID} open onOpenChange={close} />,
      "SALES_STAFF",
    );
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("radio", { name: "Sau 1 giờ" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Hẹn nhắc" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${BASE}/snooze`, {
        until: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000Z$/),
      }),
    );
  });
});

describe("Gộp vào… (D7)", () => {
  it("preselects the oldest candidate, lists the consequences, opens the target after merging", async () => {
    const api = mockApi("SALES_STAFF", {
      get: {
        [`${BASE}/merge-candidates`]: () => [
          {
            ...conversation,
            id: "newer",
            subject: "Hỏi phí ship",
            createdAt: "2026-12-02T01:00:00Z",
          },
          { ...conversation, id: "older", subject: "Đặt in ly", createdAt: "2026-11-01T01:00:00Z" },
        ],
      },
      post: { [`${BASE}/merge`]: () => ({ ...conversation, id: "older" }) },
    });
    renderScreen(
      <MergeDialog conversationId={CONVERSATION_ID} open onOpenChange={close} />,
      "SALES_STAFF",
    );
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByRole("radio", { name: /Đặt in ly/ })).toBeChecked();
    expect(within(dialog).getByText("Không hoàn tác được.")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Gộp hội thoại" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${BASE}/merge`, { targetId: "older" }),
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/chat/older"));
  });
});

describe("Gắn chứng từ (D12.6)", () => {
  const DOCUMENTS = `/chat/customers/${conversation.customerId}/documents`;
  const documentsOf = (params: unknown) => {
    const { kind, q } = params as { kind: string; q?: string };
    if (kind === "DESIGN")
      return [
        { kind, refId: "d1", label: "Ly giấy 12oz logo xanh", status: "APPROVED" },
        { kind, refId: "d2", label: "Hộp giấy logo đỏ", status: "APPROVED" },
      ];
    const contracts = [
      { kind, refId: "c1", label: "HD-20261030-700085", status: "SIGNED" },
      { kind, refId: "c2", label: "HD-20261112-700101", status: "DRAFT" },
    ];
    return q ? contracts.filter((row) => row.label.includes(q)) : contracts;
  };

  function renderAttach() {
    const api = mockApi("SALES_STAFF", {
      get: { [DOCUMENTS]: documentsOf },
      post: { [`${BASE}/contexts`]: () => conversation },
    });
    renderScreen(
      <AttachContextDialog
        conversation={chatConversationSchema.parse(conversation)}
        open
        onOpenChange={close}
      />,
      "SALES_STAFF",
    );
    return api;
  }

  it("offers all nine kinds; searches the customer's documents of the chosen kind and attaches one", async () => {
    const api = renderAttach();
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("combobox", { name: /Loại chứng từ/ }));
    const kinds = await screen.findAllByRole("option");
    expect(kinds.map((option) => option.textContent)).toEqual(
      CHAT_ATTACHABLE_CONTEXTS.map((kind) => CHAT_CONTEXT_LABELS[kind]),
    );
    await userEvent.click(screen.getByRole("option", { name: "Hợp đồng" }));
    await openComboboxList(userEvent, "Chứng từ");
    expect(await screen.findByRole("option", { name: /HD-20261112-700101/ })).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(
      DOCUMENTS,
      expect.objectContaining({
        params: { kind: "CONTRACT", limit: expect.any(Number) },
      }),
    );
    await userEvent.type(screen.getByPlaceholderText("Gõ số chứng từ hoặc tên…"), "20261030");
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(
        DOCUMENTS,
        expect.objectContaining({
          params: { kind: "CONTRACT", q: "20261030", limit: expect.any(Number) },
        }),
      ),
    );
    await waitFor(() =>
      expect(screen.queryByRole("option", { name: /HD-20261112-700101/ })).not.toBeInTheDocument(),
    );
    await userEvent.click(screen.getByRole("option", { name: /HD-20261030-700085/ }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Gắn" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${BASE}/contexts`, { kind: "CONTRACT", id: "c1" }),
    );
  });

  it("leaves out a document already attached to the conversation", async () => {
    renderAttach();
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("combobox", { name: /Loại chứng từ/ }));
    await userEvent.click(await screen.findByRole("option", { name: "Thiết kế" }));
    await openComboboxList(userEvent, "Chứng từ");
    expect(await screen.findByRole("option", { name: /Hộp giấy logo đỏ/ })).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: /Ly giấy 12oz logo xanh/ }),
    ).not.toBeInTheDocument();
  });
});
