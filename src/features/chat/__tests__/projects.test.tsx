import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";

import { conversation, CUSTOMER_ID, customerText } from "../__fixtures__/chat";
import { ProjectMessageContext } from "../components/projects/message-context";
import { MoveMessageAction } from "../components/projects/MoveMessageAction";
import { ProjectPicker } from "../components/projects/ProjectPicker";
import { QuickQuotePicker } from "../components/projects/QuickQuotePicker";
import { conversationProjectName, latestProjectStatus } from "../project-selectors";
import { chatConversationSchema, chatMessageSchema } from "../schemas";
import { mockApi, renderScreen } from "@/test/api-screen";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockClear();
});

const project = {
  id: "p1",
  name: "Ly xanh",
  status: "ACTIVE",
  defaultProject: false,
  approvedDesigns: [
    {
      id: "d1",
      name: "Mẫu xanh",
      customerSku: "LY-XANH",
      previewUrl: "https://files.example.com/ly-xanh.png?sig=1",
      unitsPerCarton: 1000,
    },
    { id: "d2", name: "Mẫu đỏ", customerSku: "LY-DO", previewUrl: null, unitsPerCarton: 1000 },
  ],
};

const conv = chatConversationSchema.parse({
  ...conversation,
  assignedAgentId: "u-test",
  project: { id: project.id, name: project.name },
});

const message = chatMessageSchema.parse(customerText);

const projectsPath = `/customers/${CUSTOMER_ID}/design-projects`;

describe("project chat", () => {
  it("labels project/general and translates latest quote status", () => {
    expect(conversationProjectName(conv)).toBe("Ly xanh");
    expect(conversationProjectName({ project: null })).toBe(L.general);
    expect(
      latestProjectStatus({
        cardKind: "QUOTE",
        status: "SENT",
        number: "QT-1",
        messageId: "m",
        seq: 1,
        sentAt: "",
      }),
    ).toContain("QT-1");
  });
  it("S7: an unknown status reads as the card kind, never 'Chưa rõ trạng thái'; nothing known → no line", () => {
    const base = { messageId: "m", seq: 1, sentAt: "" };
    expect(
      latestProjectStatus({
        ...base,
        cardKind: "PAYMENT_INFO",
        status: "WHATEVER",
        number: "HD-1",
      }),
    ).toBe("HD-1 · Thông tin chuyển khoản");
    expect(
      latestProjectStatus({ ...base, cardKind: "NEW_KIND", status: null, number: null }),
    ).toBeNull();
    expect(
      latestProjectStatus({ ...base, cardKind: "QUOTE", status: "SENT", number: "QT-1" }),
    ).not.toContain(L.unknownStatus);
  });
  it("quick picker opens the existing quote form with project and carton lines", async () => {
    mockApi("SALES_STAFF", { get: { [projectsPath]: () => [project] } });
    renderScreen(<QuickQuotePicker conversation={conv} allowed />, "SALES_STAFF");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: L.quick }));
    await user.type(
      await screen.findByRole("spinbutton", { name: `${L.cartons} · Mẫu xanh` }),
      "12",
    );
    await user.click(screen.getByRole("button", { name: L.continue }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    const href = String(push.mock.calls[0]?.[0]);
    expect(
      JSON.parse(new URL(href, "http://local").searchParams.get("quickQuote") ?? "{}"),
    ).toEqual({
      customerId: CUSTOMER_ID,
      projectId: "p1",
      lines: [{ sku: "LY-XANH", cartons: 12 }],
    });
  });
  it("each design row shows its preview (alt = design name), its SKU and a labelled carton box", async () => {
    mockApi("SALES_STAFF", { get: { [projectsPath]: () => [project] } });
    renderScreen(<QuickQuotePicker conversation={conv} allowed />, "SALES_STAFF");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: L.quick }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByRole("img", { name: "Mẫu xanh" })).toHaveAttribute(
      "src",
      "https://files.example.com/ly-xanh.png?sig=1",
    );
    // No preview → a placeholder that still says which design it is
    expect(within(dialog).getByRole("img", { name: `Mẫu đỏ — ${L.noPreview}` })).toBeVisible();
    expect(within(dialog).getByText("LY-XANH")).toBeVisible();
    expect(within(dialog).getAllByText(L.cartons)).toHaveLength(2);
    expect(
      within(dialog).getByRole("spinbutton", { name: `${L.cartons} · Mẫu đỏ` }),
    ).toHaveAttribute("placeholder", "0");
    expect(within(dialog).getByText(L.quickHint)).toBeVisible();
  });
  it("hides quick quote without quote permission", async () => {
    mockApi("PRODUCTION_COORDINATOR");
    renderScreen(
      <>
        <QuickQuotePicker conversation={conv} allowed />
        <QuickQuotePicker conversation={{ ...conv, project: null }} allowed />
      </>,
      "PRODUCTION_COORDINATOR",
    );
    await waitFor(() => expect(screen.queryByRole("button", { name: L.quick })).toBeNull());
    expect(screen.queryByRole("button", { name: L.quick })).toBeNull();
  });
  it("offers a quote from a general conversation: pick a project first", async () => {
    mockApi("SALES_STAFF", { get: { [projectsPath]: () => [project] } });
    renderScreen(
      <QuickQuotePicker conversation={{ ...conv, project: null }} allowed />,
      "SALES_STAFF",
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: L.quick }));
    expect(await screen.findByText(L.pickFirst)).toBeVisible();
    await user.click(screen.getByRole("button", { name: /Mở danh sách Dự án/ }));
    await user.click(await screen.findByRole("option", { name: /Ly xanh/ }));
    expect(
      await screen.findByRole("spinbutton", { name: `${L.cartons} · Mẫu xanh` }),
    ).toBeVisible();
  });
  it("a general conversation of a customer with no project explains what to do", async () => {
    mockApi("SALES_STAFF", { get: { [projectsPath]: () => [] } });
    renderScreen(
      <QuickQuotePicker conversation={{ ...conv, project: null }} allowed />,
      "SALES_STAFF",
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: L.quick }));
    expect(await screen.findByText(L.noProjects)).toBeVisible();
  });
  it("the project picker of a customer with no project says so (not the dossier's empty text)", async () => {
    mockApi("SALES_STAFF", { get: { [projectsPath]: () => [] } });
    renderScreen(
      <ProjectPicker customerId={CUSTOMER_ID} value="" onChange={vi.fn()} />,
      "SALES_STAFF",
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /Mở danh sách Dự án/ }));
    expect(await screen.findByText(L.noProjects)).toBeVisible();
    expect(screen.queryByText(L.empty)).toBeNull();
  });
  it("hides move when the customer has no other project", async () => {
    mockApi("SALES_STAFF", { get: { [projectsPath]: () => [project] } });
    renderScreen(
      <ProjectMessageContext.Provider value={conv}>
        <MoveMessageAction message={message} />
      </ProjectMessageContext.Provider>,
      "SALES_STAFF",
    );
    await waitFor(() => expect(screen.queryByRole("button", { name: L.move })).toBeNull());
  });
  it("offers move from a general conversation when the customer has a project", async () => {
    mockApi("SALES_STAFF", { get: { [projectsPath]: () => [project] } });
    renderScreen(
      <ProjectMessageContext.Provider value={{ ...conv, project: null }}>
        <MoveMessageAction message={message} />
      </ProjectMessageContext.Provider>,
      "SALES_STAFF",
    );
    expect(await screen.findByRole("button", { name: L.move })).toBeVisible();
  });
  it("assignee moves customer text and sees target conversation", async () => {
    const api = mockApi("SALES_STAFF", {
      get: { [projectsPath]: () => [{ ...project, id: "p2" }] },
      post: {
        [`/chat/conversations/${conv.id}/messages/${message.id}/move`]: () => ({
          conversationId: "target",
          copy: { ...message, conversationId: "target" },
          replayed: false,
        }),
      },
    });
    renderScreen(
      <ProjectMessageContext.Provider value={conv}>
        <MoveMessageAction message={message} />
      </ProjectMessageContext.Provider>,
      "SALES_STAFF",
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: L.move }));
    await user.click(screen.getByRole("button", { name: /Mở danh sách Dự án/ }));
    await user.click(await screen.findByRole("option", { name: /Ly xanh/ }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: L.move }));
    expect(await screen.findByRole("link", { name: L.openTarget })).toHaveAttribute(
      "href",
      "/admin/chat/target",
    );
    expect(api.post).toHaveBeenCalledWith(expect.stringContaining("/move"), { projectId: "p2" });
  });
  it("a chat supervisor moves a customer's message in a conversation assigned to someone else (BE steers)", async () => {
    mockApi("SALES_STAFF", {}, { extra: ["chat-supervision:UPDATE", "chat-supervision:READ"] });
    renderScreen(
      <ProjectMessageContext.Provider value={{ ...conv, assignedAgentId: "other" }}>
        <MoveMessageAction message={message} />
      </ProjectMessageContext.Provider>,
      "SALES_STAFF",
    );
    expect(await screen.findByRole("button", { name: L.move })).toBeVisible();
  });
  it.each(["CLOSED", "ACTIVE"])("hides move for closed/system/non-assignee (%s)", (status) => {
    mockApi("SALES_STAFF");
    renderScreen(
      <ProjectMessageContext.Provider
        value={{
          ...conv,
          status: status === "CLOSED" ? "CLOSED" : "ACTIVE",
          assignedAgentId: "other",
        }}
      >
        <MoveMessageAction message={message} />
        <MoveMessageAction message={{ ...message, senderType: "SYSTEM" }} />
      </ProjectMessageContext.Provider>,
      "SALES_STAFF",
    );
    expect(screen.queryByRole("button", { name: L.move })).toBeNull();
  });
});
