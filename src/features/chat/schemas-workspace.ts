/**
 * Chat workspace DTOs (CHAT-HOP-DONG §3.3, §3.4): scope counts, the people a conversation can go to (supervisors,
 * consultees), internal questions, merge candidates, document candidates and the conversation's log
 * (`ChatLogEntryView`). Every field the overhaul adds is nullish or defaulted so an older backend still parses.
 */

import { z } from "zod";

import { CHAT_INTERNAL_REQUEST_STATUSES } from "@/constants/labels-chat-actions";

import { bePageSchema } from "@/lib/api/page-schema";
import { omittedOrNull } from "@/lib/validation/primitives";

import { chatConversationStatusSchema } from "./schemas-conversation";

/** `GET /chat/inbox/counts` (D12.7). */
export const inboxCountsSchema = z.object({
  mine: z.number().int().default(0),
  mineWaitingOnSales: z.number().int().default(0),
  queue: z.number().int().default(0),
  overdue: z.number().int().default(0),
  mentions: z.number().int().default(0),
  snoozed: z.number().int().default(0),
  escalatedToMe: z.number().int().default(0),
  internalRequestsAssigned: z.number().int().default(0),
});

/** `GET /chat/supervisors` (D6.1): active holders of `chat-supervision:UPDATE` + `:READ`. */
export const supervisorSchema = z.object({
  userId: z.string(),
  name: z.string(),
  online: z.boolean().default(false),
});
export const supervisorListSchema = z.array(supervisorSchema);

/**
 * `GET /chat/consultees` (D4): active holders of `chat-internal-requests:UPDATE`, without the caller — the BE answers
 * `ChatStaffView` (`id`, not `userId`, as `GET /chat/staff`).
 */
export const consulteeSchema = z.object({
  id: z.string(),
  name: z.string(),
  roles: z.array(z.object({ code: z.string(), name: z.string() })).default([]),
});
export const consulteeListSchema = z.array(consulteeSchema);

const personSchema = z.object({ userId: z.string(), name: omittedOrNull(z.string()) });

/** §3.4 `InternalRequestView`: never carries the conversation's content (16 BR-16). */
export const internalRequestSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  customerId: z.string(),
  customerCode: omittedOrNull(z.string()),
  customerName: omittedOrNull(z.string()),
  context: z
    .object({ kind: z.string(), refId: z.string(), label: omittedOrNull(z.string()) })
    .nullish(),
  askedBy: personSchema,
  assignee: personSchema,
  question: z.string(),
  status: z.enum(CHAT_INTERNAL_REQUEST_STATUSES),
  askedAt: z.string(),
  answer: omittedOrNull(z.string()),
  answeredAt: omittedOrNull(z.string()),
  withdrawnAt: omittedOrNull(z.string()),
  withdrawnReason: omittedOrNull(z.string()),
  canAnswer: z.boolean().default(false),
  canWithdraw: z.boolean().default(false),
  canOpenConversation: z.boolean().default(false),
});
export const internalRequestListSchema = z.array(internalRequestSchema);
export const internalRequestPageSchema = bePageSchema(internalRequestSchema);

/** `GET /chat/customers/{id}/documents` (D12.6): candidates of all nine kinds. */
export const documentCandidateSchema = z.object({
  kind: z.string(),
  refId: z.string(),
  label: omittedOrNull(z.string()),
  status: omittedOrNull(z.string()),
  createdAt: omittedOrNull(z.string()),
});
export const documentCandidateListSchema = z.array(documentCandidateSchema);

/** `ChatLogEntryView` of `GET …/events` (D12.2), the oldest first. */
export const chatLogEntrySchema = z.object({
  id: z.string(),
  type: z.string(),
  actorType: omittedOrNull(z.string()),
  actorId: omittedOrNull(z.string()),
  actorName: omittedOrNull(z.string()),
  at: z.string(),
  from: chatConversationStatusSchema.nullish(),
  to: chatConversationStatusSchema.nullish(),
  contextId: omittedOrNull(z.string()),
  messageId: omittedOrNull(z.string()),
  targetUserId: omittedOrNull(z.string()),
  targetName: omittedOrNull(z.string()),
  note: omittedOrNull(z.string()),
  detail: z.record(z.string(), z.unknown()).nullish(),
});
export const chatLogSchema = z.array(chatLogEntrySchema);

export type InboxCounts = z.infer<typeof inboxCountsSchema>;
export type Supervisor = z.infer<typeof supervisorSchema>;
export type Consultee = z.infer<typeof consulteeSchema>;
export type InternalRequest = z.infer<typeof internalRequestSchema>;
export type DocumentCandidate = z.infer<typeof documentCandidateSchema>;
export type ChatLogEntry = z.infer<typeof chatLogEntrySchema>;
