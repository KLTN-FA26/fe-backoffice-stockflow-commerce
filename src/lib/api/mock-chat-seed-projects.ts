/**
 * Rows of the project conversations seed (vòng kiểm 3): the threads of `mock-chat-seed-projects-data.ts` as two ACTIVE
 * conversations of "Khách hàng demo" assigned to the Sales demo account (USER-SALE-01), one in the design project
 * "Ly logo xanh 2026" (with its DESIGN_PROJECT context) and one general ("Trao đổi chung").
 */

import { CHAT_SEED } from "./mock-chat-seed";
import {
  generalLines,
  H,
  M,
  PROJECT_CHAT_SEED,
  PROJECT_NAME,
  projectLines,
} from "./mock-chat-seed-projects-data";
import { WORKSPACE_ACTORS } from "./mock-chat-seed-workspace";
import { MOCK_PROJECT_XANH } from "./mock-quote-project";

import type {
  MockChatContext,
  MockChatMessage,
  MockConversation,
  MockReadMarker,
} from "./mock-chat-seed";
import type { Line } from "./mock-chat-seed-projects-data";

export { PROJECT_CHAT_SEED, PROJECT_MERGE_ASK } from "./mock-chat-seed-projects-data";

function thread(conversationId: string, lines: Line[], at: (o: number) => string) {
  return lines.map(({ offset, card, ...line }, i): MockChatMessage => ({
    ...line,
    conversationId,
    seq: i + 1,
    kind: card ? "CARD" : "TEXT",
    visibility: "CUSTOMER",
    clientMessageId: null,
    contextId: null,
    card: card ? { ...card, updatedAt: at(offset) } : null,
    attachments: [],
    mentions: [],
    sentAt: at(offset),
  }));
}

const SETTLED_NONE = {
  escalationReason: null,
  firstResponseDueAt: null,
  resolutionDueAt: null,
  resolvedAt: null,
  reopenUntil: null,
  csatScore: null,
  csatComment: null,
  csatSubmittedAt: null,
} as const;

/** An ACTIVE conversation of "Khách hàng demo" assigned to the Sales demo account. */
function conversation(
  row: Pick<MockConversation, "id" | "subject" | "projectId" | "general">,
  messages: MockChatMessage[],
  answeredSeq: number | null,
  awaitingSeq: number,
): MockConversation {
  const sentAt = (seq: number | null) => (seq ? (messages[seq - 1]?.sentAt ?? null) : null);
  return {
    ...row,
    ...SETTLED_NONE,
    customerId: CHAT_SEED.demoCustomer,
    status: "ACTIVE",
    assignedAgentId: WORKSPACE_ACTORS.sale1,
    firstRespondedAt: sentAt(answeredSeq),
    createdAt: sentAt(1) ?? "",
    lastMessageSeq: messages.length,
    lastMessageAt: sentAt(messages.length),
    awaitingReplySince: sentAt(awaitingSeq),
  };
}

export function projectChatSeed(now: number) {
  const at = (offset: number) => new Date(now + offset).toISOString();
  const S = PROJECT_CHAT_SEED;
  const project = thread(S.projectConversation, projectLines(), at);
  const general = thread(S.generalConversation, generalLines(), at);
  const conversations: MockConversation[] = [
    conversation(
      {
        id: S.projectConversation,
        subject: PROJECT_NAME,
        projectId: MOCK_PROJECT_XANH,
        general: false,
      },
      project,
      2,
      4,
    ),
    conversation(
      { id: S.generalConversation, subject: "Trao đổi chung", projectId: null, general: true },
      general,
      null,
      1,
    ),
  ];
  const contexts: MockChatContext[] = [
    {
      id: S.projectContext,
      conversationId: S.projectConversation,
      kind: "DESIGN_PROJECT",
      refId: MOCK_PROJECT_XANH,
      primary: true,
      attachedAt: at(-5 * H),
    },
  ];
  // Sales read the project thread up to their own reply: the merge ask and its card are new to them
  const markers: MockReadMarker[] = [
    {
      conversationId: S.projectConversation,
      userId: WORKSPACE_ACTORS.sale1,
      seq: 2,
      at: at(-5 * H + 10 * M),
    },
  ];
  return { conversations, messages: [...project, ...general], contexts, markers };
}
