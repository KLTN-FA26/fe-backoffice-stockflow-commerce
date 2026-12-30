/**
 * Duyệt thiết kế — API layer (BE `DesignReviewController`, `DesignWorkflowController`, `DesignController`;
 * origin/develop 5fe7b9a16). Parse tại biên. `GET /designs/{id}/quote-requests` đã bỏ cùng yêu cầu báo giá từng bản
 * (BE PR #560, trả 404) — màn duyệt không còn đọc yêu cầu báo giá.
 *
 * Người duyệt đọc được thiết kế đang `PENDING_REVIEW` hoặc đã `APPROVED` (docs 12 BR-03, BE
 * `CustomerDesignRules.requireReader`): bản trả lại (về nháp) / đã xoá thì BE trả 404, không phải 403.
 */

import { api } from "@/lib/api/client";

import { decisionBody } from "./decision-body";

import {
  artifactLinkSchema,
  customerSkuCheckSchema,
  designArtifactListSchema,
  designAssetListSchema,
  designDecisionPageSchema,
  designDtoSchema,
  designPreflightDtoSchema,
  designSourceFileListSchema,
  reviewRoundDtoSchema,
  reviewRoundPageSchema,
  roundApprovalDtoSchema,
} from "./schemas";
import { designPlateOptionsSchema } from "./schemas-plate";

import type { DesignRoundStatus } from "@/constants";
import type { ApproveConfirm } from "./schemas-approve";
import type { DesignPlateChoice, DesignPlateOptions } from "./schemas-plate";
import type { DesignReturnExtras } from "./schemas-return";
import type { PaginatedResponse } from "@/lib/api/query-factory";
import type {
  ArtifactLink,
  Design,
  DesignArtifact,
  DesignAsset,
  DesignDecision,
  DesignDecisionOutput,
  DesignPreflight,
  DesignSourceFile,
  ReviewRound,
  RoundApproval,
} from "./types";

const DESIGNS = "/designs";
const byId = (id: string) => `${DESIGNS}/${encodeURIComponent(id)}`;
const artifact = (id: string, artifactId: string) =>
  `${byId(id)}/artifacts/${encodeURIComponent(artifactId)}`;

export interface PageParams {
  /** Trang 0-based trên dây (BE `PageResponse`). */
  page: number;
  size: number;
}

export async function getDesign(id: string, signal?: AbortSignal): Promise<Design> {
  const { data } = await api.get<unknown>(byId(id), { signal });
  return designDtoSchema.parse(data);
}

export async function listDesignHistory(
  id: string,
  params: PageParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<DesignDecision>> {
  const { data } = await api.get<unknown>(`${byId(id)}/history`, { params, signal });
  return designDecisionPageSchema.parse(data);
}

export async function listDesignArtifacts(
  id: string,
  signal?: AbortSignal,
): Promise<DesignArtifact[]> {
  const { data } = await api.get<unknown>(`${byId(id)}/artifacts`, { signal });
  return designArtifactListSchema.parse(data);
}

/** BE kiểm lại file từ đầu mỗi lần gọi (tải file về) — chậm, chỉ gọi khi người duyệt mở khối. */
export async function getArtifactPreflight(
  id: string,
  artifactId: string,
  signal?: AbortSignal,
): Promise<DesignPreflight> {
  const { data } = await api.get<unknown>(`${artifact(id, artifactId)}/preflight`, { signal });
  return designPreflightDtoSchema.parse(data);
}

export async function getArtifactDownloadUrl(
  id: string,
  artifactId: string,
  signal?: AbortSignal,
): Promise<ArtifactLink> {
  const { data } = await api.get<unknown>(`${artifact(id, artifactId)}/download-url`, { signal });
  return artifactLinkSchema.parse(data);
}

/**
 * Link để trình duyệt mở file ngay (BE ký `inline`), cho nút "Xem". Link của `download-url` ký `attachment` nên
 * trình duyệt luôn tải về, không hiện được PDF.
 */
export async function getArtifactViewUrl(
  id: string,
  artifactId: string,
  signal?: AbortSignal,
): Promise<ArtifactLink> {
  const { data } = await api.get<unknown>(`${artifact(id, artifactId)}/view-url`, { signal });
  return artifactLinkSchema.parse(data);
}

/** Ảnh khách tải lên bản thiết kế (BE `DesignAssetController`), mới nhất trước. */
export async function listDesignAssets(id: string, signal?: AbortSignal): Promise<DesignAsset[]> {
  const { data } = await api.get<unknown>(`${byId(id)}/assets`, { signal });
  return designAssetListSchema.parse(data);
}

/** File nguồn khách đính kèm (BE `DesignSourceFileController`), mới nhất trước. */
export async function listDesignSourceFiles(
  id: string,
  signal?: AbortSignal,
): Promise<DesignSourceFile[]> {
  const { data } = await api.get<unknown>(`${byId(id)}/source-files`, { signal });
  return designSourceFileListSchema.parse(data);
}

/** Link ảnh gốc: BE ký `inline` (để vẽ lên khuôn), nên "Tải về" phải tự lưu nội dung. */
export async function getAssetUrl(id: string, assetId: string): Promise<ArtifactLink> {
  const { data } = await api.get<unknown>(
    `${byId(id)}/assets/${encodeURIComponent(assetId)}/download-url`,
  );
  return artifactLinkSchema.parse(data);
}

/** Link file nguồn: BE chỉ ký `attachment` — tải về được, không mở xem trong trình duyệt. */
export async function getSourceFileUrl(id: string, sourceFileId: string): Promise<ArtifactLink> {
  const { data } = await api.get<unknown>(
    `${byId(id)}/source-files/${encodeURIComponent(sourceFileId)}/download-url`,
  );
  return artifactLinkSchema.parse(data);
}

/** Trả lại thì kèm được lỗi theo mặt in và cách in đề xuất (FE-02 §B8 `DecisionRequest`); duyệt thì bỏ qua. */
export type DecideDesignInput = { id: string; version: number } & DesignDecisionOutput &
  Partial<DesignReturnExtras> &
  ApproveConfirm & {
    /** Required by the BE to approve (400 `PLATE_CHOICE_REQUIRED` without it); ignored on a return. */
    plateChoice?: DesignPlateChoice;
  };

/**
 * Duyệt / trả lại đúng `version` đang hiển thị (12 BR-11). Lệnh chạy lâu: axios và BFF chờ 120 s theo
 * `LONG_RUNNING_ROUTES` (`constants/auth.ts`).
 */
export async function decideDesign(input: DecideDesignInput): Promise<Design> {
  const { data } = await api.post<unknown>(`${byId(input.id)}/reviews`, decisionBody(input));
  return designDtoSchema.parse(data);
}

/**
 * What the coordinator may choose for the design's plates (BE `PlateSets.Options`): read without a lock, the approval
 * checks again. `design-designs:APPROVE`; 404 for a design not waiting for the coordinator (`PENDING_REVIEW`).
 */
export async function getPlateOptions(
  id: string,
  signal?: AbortSignal,
): Promise<DesignPlateOptions> {
  const { data } = await api.get<unknown>(`${byId(id)}/plate-options`, { signal });
  return designPlateOptionsSchema.parse(data);
}

/**
 * SKU riêng Điều phối đang gõ có dùng được không (đúng luật + chưa ai giữ) — BE trả mã như sẽ lưu; không được thì
 * `CUSTOMER_SKU_INVALID` (400) / `CUSTOMER_SKU_TAKEN` (409) kèm câu tiếng Việt. Lúc duyệt BE kiểm lại.
 */
export async function checkCustomerSku(
  id: string,
  sku: string,
  signal?: AbortSignal,
): Promise<string> {
  const { data } = await api.get<unknown>(`${byId(id)}/customer-sku-check`, {
    params: { sku },
    signal,
  });
  return customerSkuCheckSchema.parse(data).sku;
}

const ROUNDS = "/design-review-rounds";
const roundById = (id: string) => `${ROUNDS}/${encodeURIComponent(id)}`;

export interface RoundListParams extends PageParams {
  /** Vắng = mọi vòng (BE mặc định); `WAITING` còn thiết kế chưa quyết định, `DECIDED` đã đóng. */
  status?: DesignRoundStatus;
}

/** Mọi vòng duyệt dự án, vòng thay đổi gần nhất trước; `status` thu hẹp thành đang chờ / đã quyết, BE không nhận sắp xếp. */
export async function listReviewRounds(
  params: RoundListParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<ReviewRound>> {
  const { data } = await api.get<unknown>(ROUNDS, {
    params: {
      page: Math.max(0, params.page),
      size: params.size,
      ...(params.status ? { status: params.status } : {}),
    },
    signal,
  });
  return reviewRoundPageSchema.parse(data);
}

/** Cả vòng đã đóng. */
export async function getReviewRound(id: string, signal?: AbortSignal): Promise<ReviewRound> {
  const { data } = await api.get<unknown>(roundById(id), { signal });
  return reviewRoundDtoSchema.parse(data);
}

export interface ApproveRoundInput {
  roundId: string;
  /** Đúng `version` đang hiển thị của từng thiết kế còn chờ (1–20, 12 BR-11), kèm SKU riêng nhập cho nó (12 §4.5). */
  designs: { id: string; version: number; customerSku: string; plateChoice: DesignPlateChoice }[];
}

/**
 * "Duyệt tất cả": BE duyệt tuần tự, thiết kế nào không duyệt được vẫn chờ. Lệnh chạy lâu (tới 20 thiết kế): axios và BFF
 * chờ 120 s theo `LONG_RUNNING_ROUTES`.
 */
export async function approveRound({
  roundId,
  designs,
}: ApproveRoundInput): Promise<RoundApproval> {
  const { data } = await api.post<unknown>(`${roundById(roundId)}/approvals`, { designs });
  return roundApprovalDtoSchema.parse(data);
}
