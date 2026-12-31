/**
 * Duyệt thiết kế của khách — BE nhánh feat/design-print-methods (`design/internal/controller/dto/*`). Jackson `non_null` → trường
 * null bị bỏ khỏi JSON → mọi trường nullable dùng `omittedOrNull`.
 */

import { z } from "zod";

import {
  DESIGN_ARTIFACT_ROLES,
  DESIGN_REASON_MAX,
  DESIGN_REVIEW_LABELS,
  DESIGN_ROUND_OUTCOMES,
  DESIGN_ROUND_STATES,
  DESIGN_SALES_OUTCOMES,
  DESIGN_STATUSES,
} from "@/constants";

import { bePageSchema } from "@/lib/api/page-schema";
import { omittedOrNull } from "@/lib/validation/primitives";
import { SKU_CODE_PATTERN, SKU_MAX_LENGTH } from "@/lib/validation/sku";

import { designLastReturnSchema, designPrintSchema } from "./schemas-print";

/* ── DTO ─────────────────────────────────────────────────────────────── */

/** `DesignDraftResponse.java`. `customerName` / `customerSku` (BE PR #390): SKU riêng chỉ có khi APPROVED. */
export const designDtoSchema = z.object({
  id: z.string(),
  customerId: omittedOrNull(z.string()),
  productId: z.string(),
  ownerUserId: omittedOrNull(z.string()),
  name: z.string(),
  spec: omittedOrNull(z.string()),
  status: z.enum(DESIGN_STATUSES),
  currentArtifactId: omittedOrNull(z.string()),
  reviewedBy: omittedOrNull(z.string()),
  reviewNotes: omittedOrNull(z.string()),
  /** Phải gửi lại khi quyết định (12 BR-11). */
  version: z.number().int(),
  parentSnapshotId: omittedOrNull(z.string()),
  productSlug: omittedOrNull(z.string()),
  sku: omittedOrNull(z.string()),
  templateCode: omittedOrNull(z.string()),
  reviewRequestedAt: omittedOrNull(z.string()),
  reviewedAt: omittedOrNull(z.string()),
  updatedAt: omittedOrNull(z.string()),
  previewArtifactId: omittedOrNull(z.string()),
  projectId: omittedOrNull(z.string()),
  /** Link ký ngắn hạn của ảnh xem trước hiện tại. */
  previewUrl: omittedOrNull(z.string()),
  variantName: omittedOrNull(z.string()),
  productName: omittedOrNull(z.string()),
  customerName: omittedOrNull(z.string()),
  customerSku: omittedOrNull(z.string()),
  variantSlug: omittedOrNull(z.string()),
  /** Cách in khách chọn (FE-02 §A9); `printColor` cũ đã bỏ — giới hạn màu nằm ở `print.maxColours`. */
  print: omittedOrNull(designPrintSchema),
  lastReturn: omittedOrNull(designLastReturnSchema),
});

/** `DesignDecisionResponse.java:6`. `decision` để chuỗi: dòng cũ có thể mang mã ngoài `DesignDecisionType`. */
export const designDecisionDtoSchema = z.object({
  actorId: omittedOrNull(z.string()),
  artifactId: omittedOrNull(z.string()),
  decision: z.string(),
  notes: omittedOrNull(z.string()),
  version: z.number().int(),
  at: z.string(),
  actorName: omittedOrNull(z.string()),
});
export const designDecisionPageSchema = bePageSchema(designDecisionDtoSchema);

/** `DesignArtifactResponse.java:7-9`. BE trả mọi file đã từng gửi, mới nhất trước. */
export const designArtifactDtoSchema = z.object({
  artifactId: z.string(),
  designId: z.string(),
  role: z.enum(DESIGN_ARTIFACT_ROLES),
  originalName: z.string(),
  contentType: z.string(),
  sizeBytes: z.number(),
  storedAt: z.string(),
  checksum: z.string(),
  documentChecksum: omittedOrNull(z.string()),
  /** Chỉ khi bản còn chờ Sale / Điều phối: thiết kế, cấu hình in hoặc quy tắc in đã đổi sau khi file này được gửi. */
  outdated: omittedOrNull(z.boolean()),
});
export const designArtifactListSchema = z.array(designArtifactDtoSchema);

/** `DesignAssetResponse`: ảnh khách tải lên bản thiết kế. `inLayout` false = tải lên nhưng không đặt vào bản vẽ. */
export const designAssetListSchema = z.array(
  z.object({
    assetId: z.string(),
    originalName: z.string(),
    contentType: z.string(),
    sizeBytes: z.number(),
    storedAt: z.string(),
    inLayout: omittedOrNull(z.boolean()),
  }),
);

/** `DesignSourceFileResponse`: file nguồn (AI, PDF, EPS, SVG, CDR) khách đính kèm; `assetId` = ảnh dựng từ file đó. */
export const designSourceFileListSchema = z.array(
  z.object({
    sourceFileId: z.string(),
    assetId: omittedOrNull(z.string()),
    format: z.string(),
    originalName: z.string(),
    sizeBytes: z.number(),
    storedAt: z.string(),
  }),
);

/** `DesignPreflightResponse.java:9-12`. */
export const designPreflightDtoSchema = z.object({
  passed: z.boolean(),
  findings: z.array(z.object({ code: z.string(), detail: z.string(), blocking: z.boolean() })),
});

/** `ArtifactDownloadResponse` — kèm `Cache-Control: no-store`. */
export const artifactLinkSchema = z.object({ url: z.string(), expiresAt: z.string() });

/* ── Input ───────────────────────────────────────────────────────────── */

const reasonTooLong = `Tối đa ${DESIGN_REASON_MAX} ký tự`;

/**
 * Quyết định của người duyệt (Điều phối sản xuất, V20261213000200) — kltn-docs 12 BR-06 / BR-11; BE `DesignReviewService.java:170-182`,
 * `DesignReviewController.DecisionRequest`: trả lại thì lý do sau khi bỏ khoảng trắng dài 1–2000; duyệt thì ghi chú tuỳ
 * chọn, ≤ 2000. Gửi bản đã bỏ khoảng trắng (BE kiểm `@Size(max = 2000)` trên chuỗi thô).
 */
export const designDecisionInputSchema = z.discriminatedUnion("approved", [
  z.object({
    approved: z.literal(true),
    notes: z
      .string()
      .trim()
      .max(DESIGN_REASON_MAX, reasonTooLong)
      .optional()
      .transform((value) => (value ? value : undefined)),
    /** SKU riêng Điều phối nhập — luật ở `customerSkuSchema` (form Duyệt thay bằng bản có quy cách gốc). */
    customerSku: z.string().optional(),
  }),
  z.object({
    approved: z.literal(false),
    notes: z
      .string()
      .trim()
      .min(1, "Nhập lý do trả lại để khách biết cần sửa gì")
      .max(DESIGN_REASON_MAX, reasonTooLong),
  }),
]);

/** Form "Duyệt" (react-hook-form): ghi chú tuỳ chọn. */
export const designApproveInputSchema = designDecisionInputSchema.options[0];

/** "Bắt đầu bằng" của SKU riêng: SKU quy cách gốc (chuẩn BE: bỏ khoảng trắng, in hoa) + "-". */
export function customerSkuPrefix(sourceSku: string): string {
  return `${sourceSku.trim().toUpperCase()}-`;
}

/**
 * SKU riêng Điều phối nhập khi duyệt — kltn-docs 12 §4.5 (chốt lại 2026-12-05: nhập tay, không tự sinh), BE
 * `CustomerSkuCode.normalize`: theo chuẩn SKU hệ thống (`lib/validation/sku`, BE `common.domain.Sku`) và bắt đầu bằng
 * `<SKU quy cách gốc>-` kèm ít nhất một ký tự đuôi. Gửi bản đã bỏ khoảng trắng + in hoa (BE lưu đúng như vậy).
 * Còn trống hay không (không trùng SKU riêng khác / SKU quy cách) là việc của BE (`GET /designs/{id}/customer-sku-check`).
 */
export function customerSkuSchema(sourceSku: string) {
  const prefix = customerSkuPrefix(sourceSku);
  return z
    .string()
    .trim()
    .toUpperCase()
    .min(1, DESIGN_REVIEW_LABELS.customerSkuRequired)
    .max(SKU_MAX_LENGTH, DESIGN_REVIEW_LABELS.customerSkuMalformed)
    .regex(SKU_CODE_PATTERN, DESIGN_REVIEW_LABELS.customerSkuMalformed)
    .refine((code) => code.startsWith(prefix) && code.length > prefix.length, {
      message: DESIGN_REVIEW_LABELS.customerSkuPrefix(prefix),
    });
}

/** `DesignReviewController.CustomerSkuCheckResponse`: mã như BE sẽ lưu, còn trống lúc đọc. */
export const customerSkuCheckSchema = z.object({ sku: z.string() });

/** Form "Trả lại" (react-hook-form). */
export const designReturnInputSchema = designDecisionInputSchema.options[1];

/* ── Vòng duyệt dự án ───────────────────────────────────────────────── */

/**
 * `DesignReviewRoundResponse.java` (dùng chung cho Sale và Điều phối) — `design` chỉ có khi bản đang chờ người xem hoặc đã
 * duyệt trong lượt này; bị trả lại hoặc khách đã rút thì chỉ còn id + kết quả. Màn lượt hiện `roundState`.
 */
export const reviewRoundDtoSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  projectName: z.string(),
  customerId: z.string(),
  customerName: omittedOrNull(z.string()),
  submittedBy: z.string(),
  submittedAt: z.string(),
  /** Vòng tự đóng khi mọi thiết kế có outcome (12 BR-20). */
  closedAt: omittedOrNull(z.string()),
  designs: z.array(
    z.object({
      designId: z.string(),
      design: omittedOrNull(designDtoSchema),
      /** Vắng khi thiết kế còn chờ. */
      outcome: omittedOrNull(z.enum(DESIGN_ROUND_OUTCOMES)),
      decidedAt: omittedOrNull(z.string()),
      salesOutcome: omittedOrNull(z.enum(DESIGN_SALES_OUTCOMES)),
      salesDecidedAt: omittedOrNull(z.string()),
      salesDecidedBy: omittedOrNull(z.string()),
      /** Vị trí trong lượt; `omittedOrNull` để lượt cũ (trước bước Sale) vẫn đọc được. */
      roundState: omittedOrNull(z.enum(DESIGN_ROUND_STATES)),
    }),
  ),
  /** Mã điều khoản cam kết quyền hình ảnh khách tick khi gửi (hiện là `IMAGE-RIGHTS/1`). */
  imageRightsTerms: omittedOrNull(z.string()),
});
export const reviewRoundPageSchema = bePageSchema(reviewRoundDtoSchema);

/** `DesignRoundApprovalResponse.java` — `SKIPPED` kèm `CONFLICT`; `NOT_APPROVED` kèm mã lỗi của lần duyệt đó. */
export const roundApprovalDtoSchema = z.object({
  outcomes: z.array(
    z.object({
      designId: z.string(),
      outcome: z.enum(["APPROVED", "NOT_APPROVED", "SKIPPED"]),
      errorCode: omittedOrNull(z.string()),
      message: omittedOrNull(z.string()),
    }),
  ),
  round: reviewRoundDtoSchema,
});
