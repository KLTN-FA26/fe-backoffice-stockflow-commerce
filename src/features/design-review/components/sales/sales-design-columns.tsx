"use client";

import { Eye, Send, Undo2 } from "lucide-react";
import { cn } from "cn";

import {
  ADMIN_ROUTES,
  DESIGN_PRINT_INFO_LABELS,
  DESIGN_ROUND_LABELS,
  DESIGN_ROUND_STATE_LABELS,
  DESIGN_ROUND_STATE_TONE_KEY,
  DESIGN_SALES_REVIEW_LABELS as S,
  OVER_LIMIT_POLICY_LABELS,
  PRINT_LAYOUT_LABELS,
} from "@/constants";

import { colourEstimate } from "@/features/design-review/colour-readings";
import { allowedSalesActions } from "@/features/design-review/lifecycle";
import {
  colourText,
  overColourLimit,
  roundStateOf,
} from "@/features/design-review/sales-selectors";

import { SignedFilePreview } from "@/components/backoffice/SignedFilePreview";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";

import { PREVIEW_CONTENT_TYPE, REVIEW_LIST_COPY, ROUND_DETAIL_LABELS as L } from "../copy";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { ReviewRoundDesign } from "@/features/design-review/types";

const DASH = <span className="text-ink-tertiary">—</span>;

export interface SalesColumnArgs {
  can: (code: PermissionCode) => boolean;
  /** Đang chuyển: khoá nút của mọi dòng (chặn bấm hai lần). */
  busy: boolean;
  onForward: (designId: string, version: number) => void;
  onReturn: (entry: ReviewRoundDesign) => void;
  onRefreshPreview: () => void;
}

/**
 * Bảng bản thiết kế của lượt, nhìn từ Sale (FE-01 §3.2 bước 7): ảnh, tên, cách in + kiểu vùng in, "2/3 màu", chính sách
 * vượt màu, số cờ Cần soát, vị trí trong lượt (`roundState`). Thao tác gom vào "⋯" (backoffice-erp-ui A6).
 */
export function salesDesignColumns({
  can,
  busy,
  onForward,
  onReturn,
  onRefreshPreview,
}: SalesColumnArgs): ColumnDef<ReviewRoundDesign>[] {
  return [
    {
      key: "preview",
      header: L.colPreview,
      className: "whitespace-normal",
      cell: ({ design }) =>
        design?.previewUrl ? (
          <SignedFilePreview
            url={design.previewUrl}
            contentType={PREVIEW_CONTENT_TYPE}
            alt={`Ảnh xem trước ${design.name}`}
            size="thumb"
            onRefresh={onRefreshPreview}
          />
        ) : (
          DASH
        ),
    },
    {
      key: "name",
      header: L.colDesign,
      cell: ({ design }) => (
        <span className="text-ink-primary block min-w-40 font-medium">
          {design?.name ?? DESIGN_ROUND_LABELS.unnamedDesign}
        </span>
      ),
    },
    {
      key: "print",
      header: S.colPrint,
      cell: ({ design }) =>
        design?.print ? (
          <span className="text-ink-primary block min-w-36">
            {design.print.methodName}
            <span className="text-ink-secondary">
              {" · "}
              {PRINT_LAYOUT_LABELS[design.print.layout] ?? design.print.layout}
            </span>
          </span>
        ) : design ? (
          <span className="text-ink-tertiary">{S.noPrint}</span>
        ) : (
          DASH
        ),
    },
    {
      key: "colours",
      header: S.colColours,
      align: "right",
      cell: ({ design }) => {
        const print = design?.print;
        // Máy đo ảnh ước tính nhiều màu hơn lời khai → hiện kèm, đỏ khi ước tính vượt giới hạn.
        const estimate = colourEstimate(print);
        const estimateOver =
          estimate !== null && print?.maxColours != null && estimate > print.maxColours;
        return (
          <span
            className={cn(
              "tabular-nums",
              overColourLimit(print) || estimateOver
                ? "text-danger font-medium"
                : "text-ink-primary",
            )}
          >
            {colourText(print)}
            {estimate !== null && DESIGN_PRINT_INFO_LABELS.estimateSuffix(estimate)}
          </span>
        );
      },
    },
    {
      key: "policy",
      header: S.colPolicy,
      cell: ({ design }) => {
        const policy = design?.print?.overLimitPolicy;
        return policy ? (
          <span className="text-ink-secondary">{OVER_LIMIT_POLICY_LABELS[policy] ?? policy}</span>
        ) : (
          DASH
        );
      },
    },
    {
      key: "flags",
      header: S.colFlags,
      align: "right",
      cell: ({ design }) => (
        <span className="text-ink-secondary tabular-nums">
          {design?.print ? design.print.reviewFlags.length : "—"}
        </span>
      ),
    },
    {
      key: "state",
      header: S.colState,
      cell: (entry) => {
        const state = roundStateOf(entry);
        return state ? (
          <StatusDot
            domain="order"
            status={DESIGN_ROUND_STATE_TONE_KEY[state]}
            label={DESIGN_ROUND_STATE_LABELS[state]}
            // The tone key is borrowed from orders for its colour: it is not this design's status.
            codeInTitle={false}
          />
        ) : (
          DASH
        );
      },
    },
    {
      key: "actions",
      header: REVIEW_LIST_COPY.actions,
      // Bản đã trả / đã rút không còn `design` (BE chỉ trả id + kết quả) → không có thao tác.
      cell: (entry) => {
        const { designId, design } = entry;
        if (!design) return DASH;
        const actions = allowedSalesActions(roundStateOf(entry), true, can).map((action) => ({
          label: action.label,
          icon: action.code === "forward" ? Send : Undo2,
          disabled: busy,
          onSelect: () =>
            action.code === "forward" ? onForward(designId, design.version) : onReturn(entry),
        }));
        return (
          <RowActionsMenu
            label={`${REVIEW_LIST_COPY.actions} — ${design.name}`}
            actions={[
              ...actions,
              { label: S.viewDesign, icon: Eye, href: ADMIN_ROUTES.designs.detail(designId) },
            ]}
          />
        );
      },
    },
  ];
}
