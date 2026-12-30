"use client";

import { useState } from "react";
import { parseAsString, useQueryState } from "nuqs";

import {
  DESIGN_PERMISSIONS,
  DESIGN_REVIEW_LABELS,
  DESIGN_STATUS_LABELS,
  DESIGN_STATUS_TONE_KEY,
} from "@/constants";

import { useCan } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { isUncertainOutcome } from "@/features/design-review/errors";
import { reviewReturnHref, useDecideDesign } from "@/features/design-review/mutations";
import { useDesign, useDesignArtifacts } from "@/features/design-review/queries";
import { currentSubmission } from "@/features/design-review/selectors";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { DetailSection } from "@/components/shared/DetailSection";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { DESIGN_DETAIL_COPY, DESIGN_DETAIL_LABELS } from "./copy";
import { DesignHistoryPanel } from "./detail/DesignHistoryPanel";
import { DesignPrintPanel } from "./detail/DesignPrintPanel";
import { DesignOverviewPanel } from "./detail/DesignOverviewPanel";
import { DesignPreview } from "./detail/DesignPreview";
import { PreflightPanel } from "./detail/PreflightPanel";
import { ReviewActions } from "./detail/ReviewActions";
import { SubmittedFiles } from "./detail/SubmittedFiles";
import { ObjectHeader } from "@/components/shared/ObjectPage";

import type { ReactNode } from "react";
import type { Design } from "@/features/design-review/types";

function FilesBlocks({ design }: { design: Design }) {
  const artifacts = useDesignArtifacts(design.id);
  const submission = currentSubmission(artifacts.data ?? []);
  return (
    <>
      <SubmittedFiles designId={design.id} submission={submission} />
      <PreflightPanel
        designId={design.id}
        printFile={submission.current.find((artifact) => artifact.role === "PRINT_READY")}
      />
    </>
  );
}

/** Bản xem 2D / 3D của thiết kế; `refresh` lấy lại link ảnh khách gửi khi hết hạn. */
export type DesignArtworkOf = (design: Design, refresh: () => void) => ReactNode;

interface DesignReviewDetailProps {
  id: string;
  artworkOf: DesignArtworkOf;
}

function DesignReviewDetailContent({ id, artworkOf }: DesignReviewDetailProps) {
  const canRead = useCan(DESIGN_PERMISSIONS.read);
  const [now] = useState(() => new Date());
  const [roundId] = useQueryState("round", parseAsString);
  const decide = useDecideDesign({ roundId });
  // Đã quyết định (hoặc không rõ kết quả): người duyệt mất quyền đọc → không tải lại chi tiết, chờ chuyển trang.
  const left = decide.isSuccess || (decide.isError && isUncertainOutcome(decide.error));
  const query = useDesign(id, { enabled: canRead && !left });
  useBreadcrumbLabel(id, query.data?.name);
  const back = {
    href: reviewReturnHref(roundId),
    label: roundId ? DESIGN_REVIEW_LABELS.backToRound : DESIGN_REVIEW_LABELS.backToRounds,
  };
  if (!canRead)
    return <LoadErrorState error={null} kind="no-read" copy={DESIGN_DETAIL_COPY} back={back} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={DESIGN_DETAIL_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (left || query.isPending) return <PageSkeleton variant="detail" />;
  const design = query.data;

  return (
    // Object page ERP (backoffice-erp-ui B10): header đối tượng (tên, mã, trạng thái, nút quyết định) → khung hồ sơ →
    // thứ đang duyệt (ảnh | bộ file, kiểm tra file in) hiện thẳng → Lịch sử.
    <div className="surface-soft surface-compact">
      <ObjectHeader
        name={design.name}
        status={{
          tone: DESIGN_STATUS_TONE_KEY[design.status],
          label: DESIGN_STATUS_LABELS[design.status] ?? design.status,
        }}
        meta={
          design.projectId ? (
            <span className="text-ink-tertiary">{DESIGN_REVIEW_LABELS.inProject}</span>
          ) : undefined
        }
        actions={<ReviewActions design={design} decide={decide} />}
      />
      <DesignOverviewPanel design={design} now={now} />
      {/* Thứ đang duyệt hiện thẳng: bản xem 3D / 2D / ảnh (2/5) | bộ file + kiểm tra file in (3/5, đủ chỗ cho tên file). */}
      <div className="grid items-start gap-5 lg:grid-cols-5">
        <div className="min-w-0 lg:col-span-2">
          <DesignPreview>{artworkOf(design, () => void query.refetch())}</DesignPreview>
        </div>
        <div className="min-w-0 space-y-5 lg:col-span-3">
          <DesignPrintPanel design={design} />
          <FilesBlocks design={design} />
        </div>
      </div>
      {/* Bảng tự có khung → mục không khung (backoffice-erp-ui B14). */}
      <div className="mt-6">
        <DetailSection title={DESIGN_DETAIL_LABELS.history} bare>
          <DesignHistoryPanel designId={design.id} />
        </DetailSection>
      </div>
    </div>
  );
}

/** Mở bằng `design-designs:VIEW_PAGE`; nút quyết định chỉ cho người có APPROVE (SALES_STAFF chỉ xem). */
export function DesignReviewDetail(props: DesignReviewDetailProps) {
  return (
    <PermissionBoundary permissions={[DESIGN_PERMISSIONS.viewPage]}>
      <DesignReviewDetailContent {...props} />
    </PermissionBoundary>
  );
}
