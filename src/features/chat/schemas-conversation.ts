/**
 * Chat phía nhân viên — DTO BE (origin/develop 438fe6fb, `chat/internal/service/ChatConversationView.java`,
 * `ChatMessageView.java`, `ChatCustomerOverview.java`). Jackson `non_null` → trường null bị BỎ → `.nullish()`.
 * Payload thẻ là JSON theo `kind` — đọc lỏng (passthrough), component tự narrow từng khoá.
 */

import { z } from "zod";

import { CHAT_CONVERSATION_STATUSES } from "@/constants";
import { CHAT_WAITING_ON } from "@/constants/labels-chat-workspace";

import { bePageSchema } from "@/lib/api/page-schema";
import { omittedOrNull } from "@/lib/validation/primitives";

import { chatMessageDealSchema, chatReplyToSchema } from "./schemas-deal";

export const chatCardSchema = z.object({
  kind: z.string(),
  state: z.string(),
  payload: z.record(z.string(), z.unknown()).nullish(),
  updatedAt: omittedOrNull(z.string()),
  customerActions: z.array(z.string()).default([]),
  /** Nút back-office vẽ ĐÚNG danh sách này (vd `CONFIRM_REQUEST`). */
  staffActions: z.array(z.string()).default([]),
});

export const chatAttachmentSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  contentType: z.string(),
  sizeBytes: z.number(),
});

export const chatMessageSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  seq: z.number().int(),
  kind: z.string(),
  /** `STAFF` = ghi chú nội bộ (khách không thấy). */
  visibility: z.string(),
  senderType: z.string(),
  senderId: omittedOrNull(z.string()),
  senderName: omittedOrNull(z.string()),
  body: omittedOrNull(z.string()),
  clientMessageId: omittedOrNull(z.string()),
  contextId: omittedOrNull(z.string()),
  card: omittedOrNull(chatCardSchema),
  attachments: z.array(chatAttachmentSchema).default([]),
  /** Nhân viên được nhắc trong ghi chú nội bộ (`ChatMessageView.mentions`); giữ lại, đừng để zod bỏ. */
  mentions: z.array(z.string()).default([]),
  sentAt: z.string(),
  editedAt: omittedOrNull(z.string()),
  deleted: z.boolean().default(false),
  /** Chat by deal (contract §2): the message it quotes ("Trả lời"); null = none. */
  replyTo: chatReplyToSchema.nullish(),
  /** Chat by deal (contract §2): its deal, or the `DESIGN` topic; null = no deal ("Tất cả" only). */
  deal: chatMessageDealSchema.nullish(),
});

export const chatContextSchema = z.object({
  id: z.string(),
  kind: z.string(),
  refId: z.string(),
  primary: z.boolean().default(false),
  label: omittedOrNull(z.string()),
  status: omittedOrNull(z.string()),
  /** Sản phẩm của ngữ cảnh PRODUCT / VARIANT — cùng `refId` mở trang quy cách; chỉ có ở chi tiết hội thoại. */
  productId: omittedOrNull(z.string()),
  /** SKU của quy cách (VARIANT), hiện cạnh tên. */
  sku: omittedOrNull(z.string()),
});

export const chatConversationStatusSchema = z.enum(CHAT_CONVERSATION_STATUSES);
const statusSchema = chatConversationStatusSchema;

/** `ChatReadMarkerView`: how far one participant read (detail only). D12.3 "Khách đã xem" reads the CUSTOMER side. */
export const chatReadMarkerSchema = z.object({
  userId: z.string(),
  side: z.string(),
  seq: z.number().int(),
  at: omittedOrNull(z.string()),
});

/** CHAT-HOP-DONG §3.4 `{userId, name}` of `waitingFor`. */
const personRefSchema = z.object({ userId: z.string(), name: omittedOrNull(z.string()) });

/** §3.4 `mergedFrom[]`: the conversations merged into this one (detail only). */
export const chatMergedFromSchema = z.object({
  id: z.string(),
  subject: omittedOrNull(z.string()),
  createdAt: omittedOrNull(z.string()),
  mergedAt: omittedOrNull(z.string()),
  lastSeq: z.number().int().default(0),
});

export const chatConversationSchema = z.object({
  id: z.string(),
  customerId: z.string(),
  project: z.object({ id: z.string(), name: omittedOrNull(z.string()) }).nullish(),
  latestStatus: z
    .object({
      cardKind: z.string(),
      status: omittedOrNull(z.string()),
      number: omittedOrNull(z.string()),
      messageId: z.string(),
      seq: z.number(),
      sentAt: z.string(),
    })
    .nullish(),
  customerName: omittedOrNull(z.string()),
  subject: omittedOrNull(z.string()),
  status: statusSchema,
  /** Chỉ nhân viên: các bước người gọi được chuyển lúc này (đọc lại chi tiết trước khi vẽ nút). */
  nextStatuses: z.array(statusSchema).default([]),
  assignedAgentId: omittedOrNull(z.string()),
  assignedAgentName: omittedOrNull(z.string()),
  /** BE-19: cờ theo người xem (chỉ ở chi tiết nhân viên); null/vắng với khách và dòng hàng đợi realtime. */
  canReply: z.boolean().nullish(),
  canClaim: z.boolean().nullish(),
  canAssign: z.boolean().nullish(),
  firstResponseOverdue: z.boolean().default(false),
  resolutionOverdue: z.boolean().default(false),
  /** BR-S08 / 16 BR-14: back in the queue because its agent's account was locked — shown first. */
  priority: z.boolean().default(false),
  escalationReason: omittedOrNull(z.string()),
  reopenUntil: omittedOrNull(z.string()),
  createdAt: z.string(),
  lastMessageAt: omittedOrNull(z.string()),
  /** The key of `sort=UPDATED` (coalesce(last_modified_at, created_at)); staff rows only. */
  modifiedOrCreatedAt: omittedOrNull(z.string()),
  lastSeq: z.number().int().default(0),
  unread: z.number().int().default(0),
  lastMessage: omittedOrNull(chatMessageSchema),
  contexts: z.array(chatContextSchema).default([]),
  readMarkers: z.array(chatReadMarkerSchema).nullish(),
  // CHAT-HOP-DONG §3.4 — every field nullish so a backend without the overhaul still parses (§7 order 2)
  general: z.boolean().nullish(),
  waitingOn: z.enum(CHAT_WAITING_ON).nullish(),
  waitingSince: z.string().nullish(),
  waitingFor: personRefSchema.nullish(),
  awaitingReplySince: z.string().nullish(),
  customerCode: z.string().nullish(),
  escalatedToId: z.string().nullish(),
  escalatedToName: z.string().nullish(),
  escalatedAt: z.string().nullish(),
  snoozedUntil: z.string().nullish(),
  snoozedByMe: z.boolean().nullish(),
  openInternalRequests: z.number().int().nullish(),
  mergedIntoId: z.string().nullish(),
  mergedFrom: z.array(chatMergedFromSchema).nullish(),
  reused: z.boolean().nullish(),
  /**
   * Staff open only (BE `ChatConversationView.messageNotSent`): why the message given was not posted into the reused
   * conversation — `NOT_ASSIGNEE` when someone else answers it. Absent = posted (or none given).
   */
  messageNotSent: z.string().nullish(),
  canSnooze: z.boolean().nullish(),
  canReopen: z.boolean().nullish(),
  canTakeOver: z.boolean().nullish(),
  canAskInternal: z.boolean().nullish(),
  /** D12.5: the row has a note mentioning the caller after their read marker (list filter `mentioned`). */
  mentioned: z.boolean().nullish(),
});
export const chatConversationPageSchema = bePageSchema(chatConversationSchema);

export const chatMessagePageSchema = z.object({
  items: z.array(chatMessageSchema),
  nextBefore: omittedOrNull(z.number().int()),
  nextSince: omittedOrNull(z.number().int()),
  lastSeq: z.number().int().default(0),
});

export type ChatCard = z.infer<typeof chatCardSchema>;
export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type ChatConversation = z.infer<typeof chatConversationSchema>;
export type ChatMessagePage = z.infer<typeof chatMessagePageSchema>;
export type ChatReadMarker = z.infer<typeof chatReadMarkerSchema>;
export type ChatMergedFrom = z.infer<typeof chatMergedFromSchema>;
