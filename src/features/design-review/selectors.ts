/** Hàm thuần của màn duyệt thiết kế — không side effect. */

import { DESIGN_GENERATED_ROLES, DESIGN_PERMISSIONS, DESIGN_SUBMISSION_ROLES } from "@/constants";

import { formatFixed } from "@/lib/format";

import { roundStateOf } from "./sales-selectors";
import { customerSkuSchema } from "./schemas";

import type { DesignRoundState } from "@/constants";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type {
  Design,
  DesignArtifact,
  DesignAsset,
  DesignSourceFile,
  OriginalFile,
  ReviewRound,
} from "./types";

export interface Submission {
  /** Bản mới nhất của mỗi role khách gửi, theo thứ tự hiển thị (role chưa có file thì vắng). */
  current: DesignArtifact[];
  /** Bản mới nhất của mỗi file hệ thống sinh khi duyệt (hướng dẫn sản xuất); rỗng khi bản chưa duyệt. */
  generated: DesignArtifact[];
  /** Các file còn lại — những lần gửi trước, mới nhất trước. */
  previous: DesignArtifact[];
}

/**
 * Bộ file đang chờ duyệt. BE trả mọi file từng gửi, không có cờ "bản hiện tại" (`DesignArtifactRepositoryAdapter.java:49-54`);
 * khi chờ duyệt khách không tải thêm được file, nên bản mới nhất (`storedAt` lớn nhất) của mỗi role là bộ đang duyệt.
 */
export function currentSubmission(artifacts: readonly DesignArtifact[]): Submission {
  const newestFirst = [...artifacts].sort((a, b) => b.storedAt.localeCompare(a.storedAt));
  const newestOf = (roles: readonly string[]) =>
    roles.flatMap((role) => newestFirst.find((artifact) => artifact.role === role) ?? []);
  const current = newestOf(DESIGN_SUBMISSION_ROLES);
  const generated = newestOf(DESIGN_GENERATED_ROLES);
  const shown = new Set([...current, ...generated].map((a) => a.artifactId));
  return { current, generated, previous: newestFirst.filter((a) => !shown.has(a.artifactId)) };
}

/**
 * Ảnh gốc và file nguồn của chính bản này: ảnh khách tải lên rồi không dùng (BE `inLayout: false`) và file nguồn của ảnh đó
 * không thuộc bản vẽ nên bỏ (docs 01 §4.8). BE chưa trả `inLayout` thì giữ ảnh.
 */
export function originalFiles(
  assets: readonly DesignAsset[],
  sources: readonly DesignSourceFile[],
): OriginalFile[] {
  const unused = new Set(assets.filter((a) => a.inLayout === false).map((a) => a.assetId));
  return [
    ...assets
      .filter((asset) => !unused.has(asset.assetId))
      .map(({ assetId, originalName, sizeBytes, storedAt }) => ({
        kind: "image" as const,
        id: assetId,
        name: originalName,
        sizeBytes,
        storedAt,
      })),
    ...sources
      .filter((source) => !source.assetId || !unused.has(source.assetId))
      .map(({ sourceFileId, format, originalName, sizeBytes, storedAt }) => ({
        kind: "source" as const,
        id: sourceFileId,
        format,
        name: originalName,
        sizeBytes,
        storedAt,
      })),
  ];
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "chờ 2 ngày", "chờ 3 giờ", "chờ 5 phút", "vừa gửi"; `null` khi chưa gửi duyệt. */
export function waitingSince(design: Pick<Design, "reviewRequestedAt">, now: Date): string | null {
  if (!design.reviewRequestedAt) return null;
  const waited = now.getTime() - new Date(design.reviewRequestedAt).getTime();
  if (waited >= DAY) return `chờ ${Math.floor(waited / DAY)} ngày`;
  if (waited >= HOUR) return `chờ ${Math.floor(waited / HOUR)} giờ`;
  if (waited >= MINUTE) return `chờ ${Math.floor(waited / MINUTE)} phút`;
  return "vừa gửi";
}

/** Chỉ thiết kế đang chờ duyệt và người có `design-designs:APPROVE`. UI-only — BE kiểm lại (12 BR-06/BR-11). */
export function isDecidable(
  design: Pick<Design, "status">,
  can: (code: PermissionCode) => boolean,
): boolean {
  return design.status === "PENDING_REVIEW" && can(DESIGN_PERMISSIONS.approve);
}

/** Nhãn theo bảng; mã lạ (dòng lịch sử cũ…) hiện nguyên văn. */
export function labelOf(labels: Readonly<Record<string, string>>, code: string): string {
  return labels[code] ?? code;
}

const KB = 1024;
const MB = KB * KB;

/** "812,4 KB", "6,0 MB". */
export function fileSizeLabel(bytes: number): string {
  return bytes < MB ? `${formatFixed(bytes / KB, 1)} KB` : `${formatFixed(bytes / MB, 1)} MB`;
}

/**
 * Phần do người gõ trong ghi chú một dòng lịch sử, hoặc `null`. BE ghi ghi chú máy bằng tiếng Anh cho mọi loại
 * (DesignDecisionType.java): RETURNED là lý do Điều phối gõ; APPROVED là "Snapshot …, SKU …, checksum …" rồi
 * ". <ghi chú>" nếu có (DesignReviewService.java:321); các loại khác (QUOTE_REQUESTED, SUBMITTED_FOR_REVIEW,
 * PREFLIGHT_FAILED…) là chuỗi máy, không hiện.
 */
export function historyNote(entry: { decision: string; notes?: string | null }): string | null {
  const notes = entry.notes?.trim();
  if (!notes) return null;
  if (entry.decision === "RETURNED") return notes;
  if (entry.decision === "APPROVED") {
    // Dòng duyệt cũ / seed demo (vd "Đạt: 300 DPI…") không có tiền tố máy: là chữ người gõ, hiện nguyên văn.
    if (!notes.startsWith("Snapshot ")) return notes;
    const typed = /\bchecksum \S+?\. ([\s\S]+)$/.exec(notes)?.[1]?.trim();
    return typed || null;
  }
  return null;
}

/**
 * Người làm của một mốc lịch sử. BE chỉ trả `actorId` (không tên, có thể là khách hoặc nhân viên) → không hiện mảnh
 * UUID (BO-UX-6): mốc do hệ thống ghi (không `actorId`) ghi "Hệ thống", còn lại bỏ trống.
 */
export function historyActor(id: string | null): string | null {
  return id ? null : "Hệ thống";
}

/** `ApproveRoundRequest.designs` @Size(min = 1, max = 20): một lần "Duyệt tất cả" gửi tối đa chừng này thiết kế. */
export const ROUND_APPROVE_BATCH_MAX = 20;

/** Thiết kế còn chờ trong vòng (chưa có outcome, đang `PENDING_REVIEW`) ở đúng `version` đang hiển thị — body "Duyệt tất cả". */
export function pendingInRound(round: Pick<ReviewRound, "designs">): {
  id: string;
  version: number;
}[] {
  return round.designs.flatMap(({ designId, design, outcome }) =>
    outcome == null && design?.status === "PENDING_REVIEW"
      ? [{ id: designId, version: design.version }]
      : [],
  );
}

/**
 * Đếm theo vị trí trong lượt (`roundState`, FE-02 §B6) nhìn từ Điều phối: còn chờ = bản Sale đã chuyển, đang
 * `PENDING_REVIEW`; bản còn ở bước Sale (`atSales`) và bản khách đã rút không phải việc của Điều phối.
 */
export function roundProgress(round: Pick<ReviewRound, "designs">): {
  approved: number;
  returned: number;
  waiting: number;
  atSales: number;
} {
  const count = (state: DesignRoundState) =>
    round.designs.filter((entry) => roundStateOf(entry) === state).length;
  return {
    approved: count("APPROVED"),
    returned: count("RETURNED"),
    waiting: count("PENDING_REVIEW"),
    atSales: count("SALES_REVIEW"),
  };
}

/**
 * Lỗi của SKU riêng đang gõ theo luật ở `customerSkuSchema` (kltn-docs 12 §4.5, chốt lại 2026-12-05), hoặc `null` nếu
 * hợp lệ — kèm mã như BE sẽ lưu (bỏ khoảng trắng, in hoa) để kiểm trùng trên BE.
 */
export function checkCustomerSkuInput(
  sourceSku: string,
  value: string,
): { code: string; problem: null } | { code: null; problem: string } {
  const parsed = customerSkuSchema(sourceSku).safeParse(value);
  return parsed.success
    ? { code: parsed.data, problem: null }
    : { code: null, problem: parsed.error.issues[0]?.message ?? "" };
}

/**
 * Mã bị nhập trùng trong cùng một lần "Duyệt tất cả" (so theo mã BE sẽ lưu) — 12 §4.5: hai thiết kế không được cùng
 * một SKU riêng. Ô trống / sai định dạng không tính.
 */
export function duplicatedCustomerSkus(codes: readonly (string | null)[]): Set<string> {
  const seen = new Set<string>();
  const twice = new Set<string>();
  for (const code of codes) {
    if (!code) continue;
    if (seen.has(code)) twice.add(code);
    seen.add(code);
  }
  return twice;
}
