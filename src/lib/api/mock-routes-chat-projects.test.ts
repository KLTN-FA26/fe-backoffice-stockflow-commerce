import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/auth-store";
import { listCustomerProjects } from "@/lib/references/customer-projects";

import { listConversations, openConversation } from "@/features/chat/api";
import { getProjectDossier, moveProjectMessage } from "@/features/chat/project-api";

import { activateMockAdapter } from "./mock-adapter";
import { chatState, postMessage, resetChatMockState } from "./mock-chat-store";
import { allMockCustomers } from "./mock-customer-store";
import { MOCK_DESIGN_PROJECTS, MOCK_PROJECT_TET, MOCK_PROJECT_XANH } from "./mock-quote-project";
import { WF02_DEMO_CUSTOMER_ID } from "./mock-quote-seed";
import { mockActorId } from "./mock-routes-inventory";

const originalAdapter = api.defaults.adapter;
beforeAll(async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
  await api.get("/quotes", { params: { page: 0, size: 1 } });
});
beforeEach(() => {
  resetChatMockState();
  useAuthStore.setState({
    user: {
      userId: "USER-SALE-01",
      fullName: "Test",
      email: "t@t.vn",
      roles: [],
      username: "t",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    isAuthenticated: true,
    status: "authenticated",
  });
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});
const open = (projectId: string) =>
  openConversation({
    customerId: WF02_DEMO_CUSTOMER_ID,
    contextKind: "DESIGN_PROJECT",
    contextId: projectId,
  });
async function sourceMessage() {
  const c = await open(MOCK_PROJECT_XANH);
  const source = chatState().conversations.find((x) => x.id === c.id);
  if (!source) throw new Error("Missing source");
  source.assignedAgentId = mockActorId("USER-SALE-01");
  const message = postMessage(source, {
    kind: "TEXT",
    senderType: "CUSTOMER",
    visibility: "CUSTOMER",
    senderId: null,
    body: "Tin của khách",
    clientMessageId: null,
    contextId: null,
    card: null,
    attachments: [],
    mentions: [],
  });
  return { source, message };
}
describe("customer projects and project chat mock routes", () => {
  it("returns projects without quotes and approved designs with SKUs", async () => {
    const projects = await listCustomerProjects(WF02_DEMO_CUSTOMER_ID);
    expect(projects.map((p) => p.id)).toContain(MOCK_PROJECT_TET);
    expect(
      projects.find((p) => p.id === MOCK_PROJECT_XANH)?.approvedDesigns[0]?.customerSku,
    ).toBeTruthy();
  });
  it("khách có thật nhưng chưa có dự án → [] (không 404)", async () => {
    const none = allMockCustomers().find(
      (c) => !MOCK_DESIGN_PROJECTS.some((p) => p.customerId === c.customerId),
    );
    if (!none) throw new Error("seed needs a customer without projects");
    expect(await listCustomerProjects(none.customerId)).toEqual([]);
  });
  it("finds or creates one open conversation per project and a separate general", async () => {
    const first = await open(MOCK_PROJECT_XANH);
    expect((await open(MOCK_PROJECT_XANH)).id).toBe(first.id);
    expect((await open(MOCK_PROJECT_TET)).id).not.toBe(first.id);
    const general = await openConversation({ customerId: WF02_DEMO_CUSTOMER_ID });
    expect(general.project ?? null).toBeNull();
    const list = await listConversations({ scope: "all", size: 100 });
    expect(list.items.find((c) => c.id === first.id)?.project?.id).toBe(MOCK_PROJECT_XANH);
  });
  it("an AUTO_CLOSED project thread has ended (BE ConversationStatus.ended): a new one is opened", async () => {
    const first = await open(MOCK_PROJECT_XANH);
    const stored = chatState().conversations.find((c) => c.id === first.id);
    if (!stored) throw new Error("Missing conversation");
    stored.status = "AUTO_CLOSED";
    expect((await open(MOCK_PROJECT_XANH)).id).not.toBe(first.id);
  });

  it("copies a message, leaves source system line and replays idempotently", async () => {
    const { source, message } = await sourceMessage();
    const input = { id: source.id, messageId: message.id, projectId: MOCK_PROJECT_TET };
    const moved = await moveProjectMessage(input);
    expect(moved.copy.body).toBe(message.body);
    expect(moved.copy.id).not.toBe(message.id);
    expect(moved.conversationId).not.toBe(source.id);
    expect((await moveProjectMessage(input)).replayed).toBe(true);
    expect(
      chatState().messages.some((m) => m.conversationId === source.id && m.senderType === "SYSTEM"),
    ).toBe(true);
  });
  it.each(["not-assignee", "closed", "system", "missing"])(
    "refuses invalid move: %s",
    async (kind) => {
      const { source, message } = await sourceMessage();
      if (kind === "not-assignee") source.assignedAgentId = "someone";
      if (kind === "closed") source.status = "CLOSED";
      if (kind === "system") message.senderType = "SYSTEM";
      const code = {
        "not-assignee": "CHAT_NOT_ASSIGNEE",
        closed: "CHAT_CONVERSATION_ENDED",
        system: "VALIDATION_FAILED",
        missing: "CHAT_MESSAGE_NOT_FOUND",
      }[kind];
      await expect(
        moveProjectMessage({
          id: source.id,
          messageId: kind === "missing" ? crypto.randomUUID() : message.id,
          projectId: MOCK_PROJECT_TET,
        }),
      ).rejects.toMatchObject({ code });
    },
  );
  it("parses the project dossier with requests", async () => {
    const dossier = await getProjectDossier(MOCK_PROJECT_XANH);
    expect(dossier.project.id).toBe(MOCK_PROJECT_XANH);
    expect(dossier.requests.length).toBeGreaterThan(0);
  });
});
