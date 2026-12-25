"use client";

import { Eye, FileText } from "lucide-react";

import { DESIGN_QUOTE_REQUEST_LABELS as COPY } from "@/constants";

import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { Button } from "@/components/ui/button";

import { quoteRequestName } from "../lifecycle";
import { CloseRequestDialog } from "./CloseRequestDialog";
import { REQUEST_ACTION_ICON, useQuoteRequestActions } from "./useQuoteRequestActions";

import type { ProjectQuoteRequest } from "../types";
import type { CloseRequestMutation } from "./CloseRequestDialog";

/** Nút chính "Lập báo giá" của dòng — nền brand, cỡ nhỏ. */
const PRIMARY_CLASS =
  "bg-brand text-ink-inverse hover:bg-brand-hover hover:text-ink-inverse gap-1.5 whitespace-nowrap";

/**
 * Ô "Thao tác" (backoffice-erp-ui A6): "Lập báo giá" là việc chính của hộp yêu cầu nên hiện thành nút riêng khi lập được
 * (rà UI WF-02 bo-02 — không giấu trong "⋯"); "Mở chat", "Đóng" (cuối, chữ đỏ) và "Lập báo giá" khi đang tắt (kèm lý do ở
 * dòng phụ) nằm trong menu "⋯". Tên truy cập của các nút kèm tên dự án của dòng. Đầu trang chi tiết: `RequestHeaderActions`.
 */
export function QuoteRequestActions({
  row,
  close,
  viewHref,
}: {
  row: ProjectQuoteRequest;
  close: CloseRequestMutation;
  /** Có → mục đầu "Xem chi tiết" dẫn tới trang chi tiết của yêu cầu dự án. */
  viewHref?: string;
}) {
  const { actions, busy, run, closing, setClosing } = useQuoteRequestActions(row, close);
  const name = quoteRequestName(row);
  // Nút riêng chỉ khi yêu cầu còn chờ xin giá; đã xin giá thì "Yêu cầu xin giá" là lối mở, nằm trong "⋯"
  const primary = actions.find(
    (action) => action.id === "create-quote" && action.enabled && !row.pricingRequest,
  );
  const menuActions = actions.filter((action) => action !== primary);

  return (
    <div
      className="flex items-center justify-end gap-1"
      onClick={(event) => event.stopPropagation()}
    >
      {primary && (
        <Button
          type="button"
          size="xs"
          aria-label={`${primary.label}: ${name}`}
          disabled={busy(primary)}
          onClick={() => run(primary.id)}
          className={PRIMARY_CLASS}
        >
          <FileText className="size-3.5" aria-hidden="true" />
          {primary.label}
        </Button>
      )}
      <RowActionsMenu
        label={`${COPY.moreActions} với ${name}`}
        actions={[
          ...(viewHref ? [{ label: COPY.viewDetail, icon: Eye, href: viewHref }] : []),
          ...menuActions.map((action) => ({
            label: action.label,
            icon: REQUEST_ACTION_ICON[action.id],
            hint: action.hint,
            disabled: !action.enabled || busy(action),
            danger: action.id === "close",
            onSelect: () => run(action.id),
          })),
        ]}
      >
        <CloseRequestDialog
          requestId={row.id}
          close={close}
          open={closing}
          onOpenChange={setClosing}
        />
      </RowActionsMenu>
    </div>
  );
}
