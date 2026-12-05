/**
 * Mock routes of chat by deal, option A (only USE_MOCK=true), after `chat-deal-api.md`: §6 the conversation's deals,
 * §4 "Gắn vào deal", and the two pieces the send / read routes of `mock-routes-chat.ts` share — what a sent message
 * quotes and joins (§3) and the thread filtered by a deal (§5).
 */

import { registerMockRoute } from "./mock-adapter";
import {
  chatError,
  findConversation,
  guard,
  isError,
  READ,
  REFUSAL,
  UPDATE,
} from "./mock-chat-http";
import {
  dealKeyOf,
  dealLabel,
  mockDeals,
  MOCK_DESIGN_DEAL,
  readableDeal,
  resolveDeal,
} from "./mock-chat-deals";
import { chatPeople, messagesOf, messageView } from "./mock-chat-store";
import { callerMayMove, logEvent } from "./mock-chat-workspace-store";
import { bodyOf, ok, text } from "./mock-route-utils";

import type { MockChatMessage, MockConversation } from "./mock-chat-seed";
import type { MockResponseShape } from "./mock-route-utils";
import type { AxiosRequestConfig } from "axios";

const CONV = "/chat/conversations/:id";

const isNote = (m: MockChatMessage) => m.kind === "INTERNAL_NOTE" || m.visibility === "STAFF";

/**
 * §3: `replyToId` must be a message of this conversation, and a message the customer sees never quotes a note. The new
 * message takes the quoted message's deal; else the `deal` sent (validated, §1); else none.
 */
export function sentDeal(
  c: MockConversation,
  body: { replyToId?: unknown; deal?: unknown },
  customerVisible: boolean,
): { replyToId: string | null; deal: string | null } | MockResponseShape {
  const replyToId = text(body.replyToId) || null;
  const quoted = replyToId ? messagesOf(c.id).find((m) => m.id === replyToId) : undefined;
  if (replyToId && !quoted) return chatError("CHAT_MESSAGE_NOT_FOUND");
  if (quoted && customerVisible && isNote(quoted))
    return chatError("VALIDATION_FAILED", REFUSAL.replyToNote);
  const inherited = quoted ? dealKeyOf(quoted) : null;
  if (inherited) return { replyToId, deal: inherited };
  const asked = text(body.deal);
  if (!asked) return { replyToId, deal: null };
  const deal = resolveDeal(c, asked);
  return deal ? { replyToId, deal } : chatError("CHAT_DEAL_NOT_FOUND");
}

export const isDealError = (
  value: { replyToId: string | null; deal: string | null } | MockResponseShape,
): value is MockResponseShape => "status" in value && "headers" in value;

/** §5: the messages of one deal (or `DESIGN`); null when the key is not one this conversation may read (404). */
export function filterByDeal(
  c: MockConversation,
  all: MockChatMessage[],
  raw: string | null,
): MockChatMessage[] | null {
  if (!raw) return all;
  const key = readableDeal(c, raw);
  return key ? all.filter((m) => dealKeyOf(m) === key) : null;
}

/** §6: every deal with a message here, plus (project conversation) every deal of the project, newest talk first. */
async function deals(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const req = await guard(config, READ, ["id"]);
  if (isError(req)) return req;
  const c = findConversation(req.params.id ?? "");
  if (!c) return chatError("CHAT_CONVERSATION_NOT_FOUND");
  const all = messagesOf(c.id);
  const keyed = all.map((m) => ({ m, key: dealKeyOf(m) }));
  const of = (key: string) => keyed.filter((x) => x.key === key).map((x) => x.m);
  const listed = mockDeals().filter(
    (d) =>
      d.customerId === c.customerId &&
      (of(d.key).length > 0 || (!!c.projectId && d.projectId === c.projectId)),
  );
  const lastSeq = (key: string) => Math.max(0, ...of(key).map((m) => m.seq));
  const design = of(MOCK_DESIGN_DEAL);
  return ok({
    conversationId: c.id,
    total: all.length,
    untagged: keyed.filter((x) => !x.key).length,
    design: {
      key: MOCK_DESIGN_DEAL,
      messageCount: design.length,
      lastSeq: design.length ? lastSeq(MOCK_DESIGN_DEAL) : null,
    },
    deals: listed
      .map((d) => {
        const mine = of(d.key);
        return {
          key: d.key,
          label: dealLabel(d),
          messageCount: mine.length,
          lastSeq: mine.length ? lastSeq(d.key) : null,
          quote: d.quote,
          order: d.order,
          contract: d.contract,
          installments: d.installments,
          shipping: d.shipping,
          invoices: d.invoices,
          requests: mine
            .filter((m) => m.card?.kind === "QUOTE_REQUEST")
            .map((m) => ({
              requestId: text(m.card?.payload.requestId) || m.id,
              messageId: m.id,
              seq: m.seq,
            })),
        };
      })
      .sort((a, b) => (b.lastSeq ?? -1) - (a.lastSeq ?? -1)),
  });
}

/** §4: tag a person's deal-less text, file or note; the same deal again is a safe retry; never untagged. */
async function tag(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const req = await guard(config, UPDATE, ["id", "messageId"]);
  if (isError(req)) return req;
  const c = findConversation(req.params.id ?? "");
  if (!c) return chatError("CHAT_CONVERSATION_NOT_FOUND");
  const m = messagesOf(c.id).find((x) => x.id === req.params.messageId);
  if (!m) return chatError("CHAT_MESSAGE_NOT_FOUND");
  if (!callerMayMove(c, req.caller)) return chatError("CHAT_NOT_ASSIGNEE");
  const asked = text(bodyOf(config).deal);
  if (!asked) return chatError("VALIDATION_FAILED", REFUSAL.dealRequired);
  if (m.card || m.senderType === "SYSTEM") return chatError("VALIDATION_FAILED", REFUSAL.tagKind);
  const deal = resolveDeal(c, asked);
  if (!deal) return chatError("CHAT_DEAL_NOT_FOUND");
  const people = await chatPeople();
  if (m.deal)
    return m.deal === deal ? ok(messageView(m, people)) : chatError("CHAT_MESSAGE_ALREADY_TAGGED");
  m.deal = deal;
  logEvent(c, "MESSAGE_TAGGED", req.caller.id, { detail: { messageId: m.id, deal } });
  return ok(messageView(m, people));
}

export function registerChatDealRoutes(): void {
  registerMockRoute("GET", `${CONV}/deals`, deals);
  registerMockRoute("POST", `${CONV}/messages/:messageId/deal`, tag);
}
