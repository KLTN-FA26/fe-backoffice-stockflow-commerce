"use client";

import { useMemo } from "react";
import { parseAsString, useQueryState } from "nuqs";

import { ClipboardCheck, Eye } from "lucide-react";

import { ADMIN_ROUTES, DESIGN_ROUND_LABELS, DESIGN_STATUS_TONE_KEY } from "@/constants";

import { SignedFilePreview } from "@/components/backoffice/SignedFilePreview";
import {
  ColumnFilterButton,
  HeaderOptionFilter,
  withHeaderFilters,
} from "@/components/shared/ColumnHeaderFilter";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusDot } from "@/components/shared/StatusDot";
import { CELL } from "@/components/shared/column-helpers";
import { Button } from "@/components/ui/button";

import {
  PREVIEW_CONTENT_TYPE,
  REVIEW_LIST_COPY,
  ROUND_DESIGN_FILTER_COPY as F,
  ROUND_DETAIL_LABELS as L,
} from "./copy";
import { textIncludes } from "@/lib/text-match";

import { isViewable } from "@/features/design-review/round-view";
import { roundStateOf } from "@/features/design-review/sales-selectors";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ReviewRoundDesign } from "@/features/design-review/types";

type Outcome = "sales" | "waiting" | "approved" | "returned" | "withdrawn" | "gone";

const OUTCOMES: Record<Outcome, { status: string; label: string }> = {
  // Còn ở bước Sale xem trước (FE-01 §3.1): chưa tới lượt Điều phối.
  sales: { status: DESIGN_STATUS_TONE_KEY.SALES_REVIEW, label: DESIGN_ROUND_LABELS.outcomeAtSales },
  approved: { status: DESIGN_STATUS_TONE_KEY.APPROVED, label: DESIGN_ROUND_LABELS.outcomeApproved },
  // Trả lại = thiết kế về nháp (tone theo `DESIGN_STATUS_TONE_KEY`).
  returned: { status: DESIGN_STATUS_TONE_KEY.DRAFT, label: DESIGN_ROUND_LABELS.outcomeReturned },
  // Khách rút lại khi bản còn chờ Sale (FE-01 luật 11): bản về nháp như bị trả.
  withdrawn: { status: DESIGN_STATUS_TONE_KEY.DRAFT, label: DESIGN_ROUND_LABELS.outcomeWithdrawn },
  waiting: {
    status: DESIGN_STATUS_TONE_KEY.PENDING_REVIEW,
    label: DESIGN_ROUND_LABELS.outcomeWaiting,
  },
  gone: { status: DESIGN_STATUS_TONE_KEY.ARCHIVED, label: DESIGN_ROUND_LABELS.outcomeGone },
};
const OUTCOME_OPTIONS = (Object.keys(OUTCOMES) as Outcome[]).map((value) => ({
  value,
  label: OUTCOMES[value].label,
}));

/** Vị trí của thiết kế trong vòng (`roundState`, FE-02 §B6) — không theo `design.status` (bản có thể đã sang vòng sau). */
function outcomeOf(entry: ReviewRoundDesign): Outcome {
  switch (roundStateOf(entry)) {
    case "SALES_REVIEW":
      return "sales";
    case "PENDING_REVIEW":
      return "waiting";
    case "APPROVED":
      return "approved";
    case "RETURNED":
      return "returned";
    case "WITHDRAWN":
      return "withdrawn";
    default:
      return "gone";
  }
}

const DASH = <span className="text-ink-tertiary">—</span>;
const IN_TABLE = "rounded-none border-0 bg-transparent py-10 whitespace-normal";

function columns(
  roundId: string,
  canApprove: boolean,
  onRefreshPreview: () => void,
  onView: (designId: string) => void,
): ColumnDef<ReviewRoundDesign>[] {
  return [
    {
      key: "preview",
      header: L.colPreview,
      className: "whitespace-normal",
      // Bản người duyệt đọc được: bấm ảnh mở 2D / 3D ngay trên trang (docs 12 §4.4 bước 13), không bắt buộc xem.
      cell: (entry) => {
        const { design, designId } = entry;
        if (!design?.previewUrl) return DASH;
        const open = isViewable(entry) ? () => onView(designId) : undefined;
        return (
          <SignedFilePreview
            url={design.previewUrl}
            contentType={PREVIEW_CONTENT_TYPE}
            alt={open ? L.viewDesign(design.name) : `Ảnh xem trước ${design.name}`}
            size="thumb"
            onRefresh={onRefreshPreview}
            onOpen={open}
          />
        );
      },
    },
    {
      key: "name",
      header: L.colDesign,
      cell: ({ design }) => (
        <span className={`${CELL.name} block min-w-40`}>
          {design?.name ?? DESIGN_ROUND_LABELS.unnamedDesign}
        </span>
      ),
    },
    {
      key: "product",
      header: L.colProduct,
      cell: ({ design }) => (
        <span className={`${CELL.text} block min-w-40`}>
          {[design?.productName, design?.variantName].filter(Boolean).join(" · ") || "—"}
        </span>
      ),
    },
    {
      key: "sku",
      header: L.colSku,
      cell: ({ design }) => (design?.sku ? <span className={CELL.sku}>{design.sku}</span> : DASH),
    },
    {
      key: "outcome",
      header: L.colOutcome,
      cell: (entry) => {
        const dot = OUTCOMES[outcomeOf(entry)];
        return <StatusDot domain="order" status={dot.status} label={dot.label} />;
      },
    },
    {
      key: "actions",
      header: REVIEW_LIST_COPY.actions,
      // Thiết kế bị trả lại không còn `design` (BE chỉ trả id + outcome, 12 BR-03) → không có nút. Bản đã duyệt người
      // duyệt vẫn tra được (12 BR-03) → "Xem chi tiết" (trang chi tiết tự ở chế độ chỉ xem).
      cell: (entry) => {
        const { designId, design, outcome } = entry;
        const href = `${ADMIN_ROUTES.designs.detail(designId)}?round=${encodeURIComponent(roundId)}`;
        const pending = canApprove && outcome == null && roundStateOf(entry) === "PENDING_REVIEW";
        const approved = canApprove && outcome === "APPROVED" && design != null;
        if (!design || (!pending && !approved)) return DASH;
        return (
          <RowActionsMenu
            label={`${REVIEW_LIST_COPY.actions} — ${design.name}`}
            actions={[
              pending
                ? { label: DESIGN_ROUND_LABELS.reviewAndDecide, icon: ClipboardCheck, href }
                : { label: DESIGN_ROUND_LABELS.viewApproved, icon: Eye, href },
            ]}
          />
        );
      },
    },
  ];
}

/**
 * Bảng thiết kế của vòng — dữ liệu chính của trang nên hiện thẳng (backoffice-erp-ui B12/B16). BE trả cả bộ thiết kế cùng
 * vòng → lọc theo cột ở FE (khoá URL riêng). Panel có khung → bảng bỏ khung riêng (B14).
 */
export function RoundDesignsPanel({
  roundId,
  designs,
  canApprove,
  onRefreshPreview,
  onView,
}: {
  roundId: string;
  designs: readonly ReviewRoundDesign[];
  canApprove: boolean;
  onRefreshPreview: () => void;
  onView: (designId: string) => void;
}) {
  const [name, setName] = useQueryState("designName", parseAsString.withDefault(""));
  const [outcome, setOutcome] = useQueryState("designOutcome", parseAsString);
  const rows = useMemo(
    () =>
      designs.filter(
        (entry) =>
          textIncludes(entry.design?.name, name) && (!outcome || outcomeOf(entry) === outcome),
      ),
    [designs, name, outcome],
  );
  const filtering = Boolean(name.trim() || outcome);
  const clear = () => {
    void setName(null);
    void setOutcome(null);
  };

  return (
    <DetailPanel title={L.designs} count={designs.length} description={L.designsDescription} flush>
      <DataTable
        className="rounded-none border-0 shadow-none"
        data={rows}
        columns={withHeaderFilters(columns(roundId, canApprove, onRefreshPreview, onView), {
          name: (
            <ColumnFilterButton
              label={F.name.label}
              placeholder={F.name.placeholder}
              value={name}
              onChange={(value) => void setName(value || null)}
            />
          ),
          outcome: (
            <HeaderOptionFilter
              label={F.outcome.label}
              value={outcome}
              options={OUTCOME_OPTIONS}
              onChange={(value) => void setOutcome(value)}
              searchPlaceholder={F.outcome.search}
              emptyLabel={F.outcome.empty}
            />
          ),
        })}
        rowKey={(entry) => entry.designId}
        stickyHeader
        pageSize={20}
        emptyState={
          <EmptyState
            className={IN_TABLE}
            title={filtering ? F.noResults : L.emptyDesigns}
            action={
              filtering ? (
                <Button type="button" variant="outline" size="sm" onClick={clear}>
                  {REVIEW_LIST_COPY.clearFilters}
                </Button>
              ) : undefined
            }
          />
        }
      />
    </DetailPanel>
  );
}
