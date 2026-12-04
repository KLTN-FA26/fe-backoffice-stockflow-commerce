import { describe, expect, it } from "vitest";

import { CHAT_CONVERSATION_STATUSES, CHAT_PERMISSIONS } from "@/constants";

import { allowedActions, NO_ACTIONS, replyBlockedReason } from "../actions";
import { answers, CONVERSATION_TRANSITIONS, isEnded } from "../lifecycle";

import type { ChatConversationStatus } from "@/constants";
import type { ViewerFields } from "../lifecycle";

const ME = "a1a1a1a1-0000-4000-8000-000000000001";
const OTHER = "a1a1a1a1-0000-4000-8000-000000000002";

const can = (codes: readonly string[]) => (code: string) => codes.includes(code);
/** SALES_STAFF: chat UPDATE, no supervision. */
const SALES = can([CHAT_PERMISSIONS.read, CHAT_PERMISSIONS.update]);
/** SALES_MANAGER / SYSTEM_ADMIN: supervision UPDATE + READ (F31). */
const SUPERVISOR = can([
  CHAT_PERMISSIONS.read,
  CHAT_PERMISSIONS.update,
  CHAT_PERMISSIONS.supervise,
  CHAT_PERMISSIONS.superviseRead,
]);
/** F31: supervision UPDATE alone is not a supervisor. */
const HALF_SUPERVISOR = can([
  CHAT_PERMISSIONS.read,
  CHAT_PERMISSIONS.update,
  CHAT_PERMISSIONS.supervise,
]);
/** ACCOUNTANT: no chat permission at all (answers questions on their own page). */
const ACCOUNTANT = can([]);

const moves: Record<ChatConversationStatus, ChatConversationStatus[]> = {
  NEW: [],
  QUEUED: [],
  ASSIGNED: ["ACTIVE"],
  ACTIVE: ["WAITING_ON_CUSTOMER", "WAITING_ON_INTERNAL", "ESCALATED", "RESOLVED"],
  WAITING_ON_CUSTOMER: ["ACTIVE"],
  WAITING_ON_INTERNAL: ["ACTIVE"],
  ESCALATED: ["ACTIVE", "RESOLVED"],
  RESOLVED: [],
  REOPENED: ["ACTIVE"],
  AUTO_CLOSED: [],
  CLOSED: [],
};

function conv(status: ChatConversationStatus, over: Partial<ViewerFields> = {}): ViewerFields {
  return { status, nextStatuses: moves[status], assignedAgentId: ME, ...over };
}

describe("CONVERSATION_TRANSITIONS (docs 16 §5, BE ConversationStatus.MOVES, D7 merge)", () => {
  it("lists all 11 statuses", () => {
    expect(Object.keys(CONVERSATION_TRANSITIONS).sort()).toEqual(
      [...CHAT_CONVERSATION_STATUSES].sort(),
    );
  });

  it("CLOSED is terminal", () => {
    expect(CONVERSATION_TRANSITIONS.CLOSED).toEqual([]);
  });

  it("every open status closes by a merge and goes back to QUEUED by the system (F32) except NEW / QUEUED", () => {
    for (const status of CHAT_CONVERSATION_STATUSES.filter((s) => !isEnded(s))) {
      expect(CONVERSATION_TRANSITIONS[status]).toContain("CLOSED");
      if (status !== "NEW" && status !== "QUEUED")
        expect(CONVERSATION_TRANSITIONS[status]).toContain("QUEUED");
    }
  });

  it("D5: a customer message brings WAITING_ON_INTERNAL back to ACTIVE; D9 ended ones reopen", () => {
    expect(CONVERSATION_TRANSITIONS.WAITING_ON_INTERNAL).toContain("ACTIVE");
    expect(CONVERSATION_TRANSITIONS.RESOLVED).toContain("REOPENED");
    expect(CONVERSATION_TRANSITIONS.AUTO_CLOSED).toContain("REOPENED");
  });
});

describe("allowedActions — agent in charge", () => {
  it("ACTIVE: replies, notes, transfers, resolves, asks, escalates, waits for the customer, snoozes", () => {
    const actions = allowedActions(conv("ACTIVE"), ME, SALES);
    expect(actions).toMatchObject({
      reply: true,
      note: true,
      transfer: true,
      resolve: true,
      askInternal: true,
      escalate: true,
      waitCustomer: true,
      snooze: true,
      claim: false,
      takeOver: false,
      reopen: false,
    });
  });

  it("snoozed by me: unsnooze instead of snooze", () => {
    const actions = allowedActions(
      conv("ACTIVE", { snoozedUntil: "2026-12-04T01:00:00Z", snoozedByMe: true }),
      ME,
      SALES,
    );
    expect([actions.snooze, actions.unsnooze]).toEqual([false, true]);
  });

  it("RESOLVED: no reply, no moves; reopen (D9) and notes (16 BR-07) remain", () => {
    const actions = allowedActions(conv("RESOLVED"), ME, SALES);
    expect([
      actions.reply,
      actions.resolve,
      actions.transfer,
      actions.reopen,
      actions.note,
    ]).toEqual([false, false, false, true, true]);
    expect(replyBlockedReason(conv("RESOLVED"), ME, SALES)).toBe("ended");
  });

  it("a merged source offers nothing at all (work goes on in the target)", () => {
    expect(allowedActions(conv("CLOSED", { mergedIntoId: OTHER }), ME, SUPERVISOR)).toEqual(
      NO_ACTIONS,
    );
  });
});

describe("allowedActions — a colleague who only reads", () => {
  it("another agent's conversation: notes only, no moves, no hand-over; reply blocked as not theirs", () => {
    const actions = allowedActions(conv("ACTIVE", { assignedAgentId: OTHER }), ME, SALES);
    expect(actions.reply).toBe(false);
    expect(actions.note).toBe(true);
    expect([actions.resolve, actions.transfer, actions.snooze, actions.askInternal]).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(replyBlockedReason(conv("ACTIVE", { assignedAgentId: OTHER }), ME, SALES)).toBe(
      "notYours",
    );
  });

  it("a queued conversation: claim, not assign (only a supervisor assigns, S11)", () => {
    const queued = conv("QUEUED", { assignedAgentId: null });
    expect(allowedActions(queued, ME, SALES)).toMatchObject({ claim: true, assign: false });
    expect(replyBlockedReason(queued, ME, SALES)).toBe("claim");
  });
});

describe("allowedActions — supervisor (D6.3, O5)", () => {
  it("escalated to them: answers; escalated to someone else: takes over first", () => {
    expect(
      answers(conv("ESCALATED", { assignedAgentId: OTHER, escalatedToId: ME }), ME, SUPERVISOR),
    ).toBe(true);
    const elsewhere = conv("ESCALATED", { assignedAgentId: OTHER, escalatedToId: OTHER });
    const actions = allowedActions(elsewhere, ME, SUPERVISOR);
    expect([actions.reply, actions.takeOver, actions.resolve]).toEqual([false, true, true]);
    expect(replyBlockedReason(elsewhere, ME, SUPERVISOR)).toBe("takeOver");
  });

  it("an agent's ordinary conversation: steers (moves, transfer) but takes over to answer", () => {
    const actions = allowedActions(conv("ACTIVE", { assignedAgentId: OTHER }), ME, SUPERVISOR);
    expect(actions).toMatchObject({
      reply: false,
      takeOver: true,
      transfer: true,
      resolve: true,
    });
  });

  it("no agent: answers and assigns", () => {
    const actions = allowedActions(conv("QUEUED", { assignedAgentId: null }), ME, SUPERVISOR);
    expect([actions.reply, actions.assign, actions.takeOver]).toEqual([true, true, false]);
  });

  it("F31: chat-supervision:UPDATE without :READ is no supervisor", () => {
    const actions = allowedActions(conv("ACTIVE", { assignedAgentId: OTHER }), ME, HALF_SUPERVISOR);
    expect([actions.takeOver, actions.transfer]).toEqual([false, false]);
  });
});

describe("allowedActions — accountant (no chat permission)", () => {
  it("nothing, in every status", () => {
    for (const status of CHAT_CONVERSATION_STATUSES)
      expect(allowedActions(conv(status), ME, ACCOUNTANT)).toEqual(NO_ACTIONS);
  });
});

describe("allowedActions — the BE's viewer flags win over the fallback rules", () => {
  it("canReply / canTakeOver / canSnooze / canReopen / canAskInternal", () => {
    const flagged = conv("ACTIVE", {
      canReply: false,
      canTakeOver: true,
      canSnooze: false,
      canReopen: false,
      canAskInternal: false,
    });
    expect(allowedActions(flagged, ME, SALES)).toMatchObject({
      reply: false,
      takeOver: true,
      snooze: false,
      askInternal: false,
    });
  });
});

describe("allowedActions — merging is not offered (BE `canMerge` always false)", () => {
  it("the agent in charge of an open conversation gets no merge action, whatever the BE sends", () => {
    const actions = allowedActions(conv("ACTIVE", { assignedAgentId: ME }), ME, SALES);
    expect(actions).not.toHaveProperty("merge");
  });
});
