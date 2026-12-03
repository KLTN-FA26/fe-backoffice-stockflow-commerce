/**
 * Chat — DTO of the staff tools around a conversation: canned responses (S23, S24) and the per-agent report
 * (`ChatReports.AgentFigures`). Split from `schemas.ts` to keep each file under the feature size limit.
 */

import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";
import { omittedOrNull } from "@/lib/validation/primitives";

import { chatConversationStatusSchema, chatMessageSchema } from "./schemas-conversation";

/**
 * BO-UX-45: `GET /installments/{id}/transfer-instructions` (BE `InstallmentTransferResponse`, perm installments:READ):
 * what the transfer card will carry, read before sending it. `vietQr` only from BE R5-9 on (optional).
 */
export const transferInstructionsSchema = z.object({
  installmentId: z.string(),
  contractNumber: omittedOrNull(z.string()),
  orderNumber: omittedOrNull(z.string()),
  seq: z.number().int(),
  name: omittedOrNull(z.string()),
  bankName: omittedOrNull(z.string()),
  accountNumber: omittedOrNull(z.string()),
  accountName: omittedOrNull(z.string()),
  amountDue: z.number(),
  currency: z.string().default("VND"),
  reference: omittedOrNull(z.string()),
  dueDate: omittedOrNull(z.string()),
  vietQr: omittedOrNull(z.string()),
});

export const downloadLinkSchema = z.object({
  url: z.string(),
  expiresAt: omittedOrNull(z.string()),
});

/** S15 `ChatAgentView`: người trả lời khách, đang trực tuyến trước. */
export const chatAgentSchema = z.object({
  userId: z.string(),
  name: z.string(),
  online: z.boolean().default(false),
});
export const chatAgentListSchema = z.array(chatAgentSchema);

/** BE-11 `ChatStaffView`: colleague an internal note may mention (any active staff, any role). */
export const chatStaffSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: omittedOrNull(z.string()),
  roleName: omittedOrNull(z.string()),
  roles: z.array(z.object({ code: z.string(), name: z.string() })).default([]),
});
export const chatStaffListSchema = z.array(chatStaffSchema);

/** S21 `ChatSearch.Hit`: tin tìm thấy (gồm ghi chú nội bộ) kèm hội thoại chứa nó. */
export const chatSearchHitSchema = z.object({
  message: chatMessageSchema,
  conversationId: z.string(),
  customerId: z.string(),
  customerName: omittedOrNull(z.string()),
  subject: omittedOrNull(z.string()),
  conversationStatus: chatConversationStatusSchema,
});
export const chatSearchPageSchema = bePageSchema(chatSearchHitSchema);

/** S22 `StaffUnread`: tin chưa đọc ở hội thoại giao cho mình + số hội thoại chờ nhận. */
export const chatStaffUnreadSchema = z.object({
  conversations: z.number().int().default(0),
  messages: z.number().int().default(0),
  queued: z.number().int().default(0),
});

/** S24 `CannedResponses.View`: câu trả lời mẫu, mẫu dùng chung trước. */
export const cannedResponseSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  shortcut: omittedOrNull(z.string()),
  category: omittedOrNull(z.string()),
  shared: z.boolean().default(false),
  /** Chủ sở hữu (mẫu dùng chung thì không có). */
  ownerId: omittedOrNull(z.string()),
  /** Khoá lạc quan: gửi lại khi sửa. */
  version: z.number().int().default(0),
});
export const cannedResponseListSchema = z.array(cannedResponseSchema);

/**
 * Form câu mẫu — luật của BE `CannedResponse`: tiêu đề ≤ 200, nội dung ≤ 4000 (cắt khoảng trắng đầu / cuối), phím tắt
 * 1–32 ký tự a-z 0-9 `-` `_` bắt đầu bằng chữ hoặc số, nhóm ≤ 64.
 */
export const CANNED_TITLE_MAX = 200;
export const CANNED_BODY_MAX = 4000;
export const CANNED_CATEGORY_MAX = 64;
export const cannedResponseInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Nhập tiêu đề.")
    .max(CANNED_TITLE_MAX, `Tiêu đề tối đa ${CANNED_TITLE_MAX} ký tự.`),
  body: z
    .string()
    .trim()
    .min(1, "Nhập nội dung.")
    .max(CANNED_BODY_MAX, `Nội dung tối đa ${CANNED_BODY_MAX} ký tự.`),
  shortcut: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^([a-z0-9][a-z0-9_-]{0,31})?$/,
      "Phím tắt gồm 1–32 chữ thường, số, '-' hoặc '_', bắt đầu bằng chữ hoặc số.",
    ),
  category: z.string().trim().max(CANNED_CATEGORY_MAX, `Nhóm tối đa ${CANNED_CATEGORY_MAX} ký tự.`),
  shared: z.boolean(),
});
export type CannedResponseInput = z.infer<typeof cannedResponseInputSchema>;

/** S23 `CannedResponses.Rendered`: câu mẫu đã điền biến của hội thoại ({customerName}, {quoteCode}…). */
export const cannedPreviewSchema = z.object({
  cannedResponseId: z.string(),
  conversationId: z.string(),
  text: z.string(),
});

/** Một dòng báo cáo của Sale, hoặc dòng tổng (`ChatReports.AgentFigures`); trung bình null khi chưa có dữ liệu. */
export const agentFiguresSchema = z.object({
  agentId: omittedOrNull(z.string()),
  agentName: omittedOrNull(z.string()),
  conversations: z.number().int().default(0),
  answered: z.number().int().default(0),
  averageFirstResponseMinutes: omittedOrNull(z.number()),
  firstResponsesOverdue: z.number().int().default(0),
  resolved: z.number().int().default(0),
  averageResolutionHours: omittedOrNull(z.number()),
  csatCount: z.number().int().default(0),
  csatAverage: omittedOrNull(z.number()),
  /** Khoá "1".."5" → số đánh giá. */
  csatDistribution: z.record(z.string(), z.number().int()).default({}),
});
export const chatAgentsReportSchema = z.object({
  from: z.string(),
  to: z.string(),
  total: agentFiguresSchema,
  agents: z.array(agentFiguresSchema).default([]),
});

export type CannedResponse = z.infer<typeof cannedResponseSchema>;
export type AgentFigures = z.infer<typeof agentFiguresSchema>;
export type ChatAgentsReport = z.infer<typeof chatAgentsReportSchema>;
export type ChatStaff = z.infer<typeof chatStaffSchema>;
export type TransferInstructions = z.infer<typeof transferInstructionsSchema>;
export type ChatAgent = z.infer<typeof chatAgentSchema>;
export type ChatSearchHit = z.infer<typeof chatSearchHitSchema>;
export type ChatStaffUnread = z.infer<typeof chatStaffUnreadSchema>;
