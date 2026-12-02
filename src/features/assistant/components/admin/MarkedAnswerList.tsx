"use client";

import { ClipboardCopy, ThumbsDown } from "lucide-react";

import { ANSWER_VERDICTS, ASSISTANT_PERMISSIONS } from "@/constants/assistant";
import { ANSWER_VERDICT_LABELS, MARKED_ANSWERS_LABELS } from "@/constants/labels-assistant-admin";

import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatDate } from "@/lib/format/date";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { HeaderDateRangeFilter, withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { ListToolbar } from "@/components/shared/ListToolbar";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { useAssistantUi } from "@/providers/assistant-ui";

import { useAssistantGate } from "../../gate";
import { goldenCaseText } from "../../selectors-admin";

import { MARKED_ANSWERS_COPY } from "./admin-copy";
import { copyText } from "./copy-text";
import { MARKED_ANSWER_COLUMNS } from "./marked-answer-columns";
import { useMarkedAnswersState } from "./useMarkedAnswersState";

import type { MarkedAnswer } from "../../types";

type AnswerVerdict = (typeof ANSWER_VERDICTS)[number];

const L = MARKED_ANSWERS_LABELS;
const VERDICT_OPTIONS = ANSWER_VERDICTS.map((value) => ({
  value,
  label: ANSWER_VERDICT_LABELS[value],
}));

/** Ngày trên URL sai định dạng → chip hiện nguyên chữ (`formatDate` ném lỗi). */
function dayLabel(day: string): string {
  try {
    return formatDate(day);
  } catch {
    return day;
  }
}

function MarkedAnswerListContent() {
  // Gate trước khi gọi API (cờ + `assistant-feedback:READ`). Backend phải re-check (`@RequiresPermission`).
  const canRead = useAssistantGate(ASSISTANT_PERMISSIONS.feedbackRead);
  const s = useMarkedAnswersState(canRead);

  const columns = [
    ...withHeaderFilters(MARKED_ANSWER_COLUMNS, {
      givenAt: (
        <HeaderDateRangeFilter
          label={L.dateFilter}
          from={s.from}
          to={s.to}
          onChange={s.setDates}
          quickKind="past"
        />
      ),
    }),
    rowActionsColumn<MarkedAnswer>((row) => ({
      label: L.rowActions(row.question ?? L.noQuestion),
      actions: [
        {
          label: L.copyGoldenCase,
          icon: ClipboardCopy,
          onSelect: () => void copyText(goldenCaseText(row)),
        },
      ],
    })),
  ];

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canRead && (
        <ListToolbar<AnswerVerdict, never, never>
          controlsIn="summary"
          statusOptions={VERDICT_OPTIONS}
          selectedStatuses={[s.verdict]}
          onToggleStatus={s.toggleVerdict}
          onClearStatuses={s.clearVerdict}
          hasStatusFilter={s.verdictFiltered}
          // Chỉ chip của bộ lọc đang khác mặc định (bo-28)
          summaryItems={[
            ...(s.verdictFiltered
              ? [
                  {
                    label: L.verdict,
                    value: ANSWER_VERDICT_LABELS[s.verdict],
                    active: true,
                    onClear: s.clearVerdict,
                  },
                ]
              : []),
            ...(s.hasDates
              ? [
                  {
                    label: L.dateChip,
                    value: `${s.from ? dayLabel(s.from) : "…"} – ${s.to ? dayLabel(s.to) : "…"}`,
                    active: true,
                    onClear: s.clearDates,
                  },
                ]
              : []),
          ]}
          onResetAll={s.clearFilters}
          resetDisabled={!s.hasFilters}
        />
      )}
      <ServerTableBody
        query={s.query}
        canRead={canRead}
        columns={columns}
        rowKey={(row) => row.feedbackId}
        noun={L.noun}
        errorCopy={MARKED_ANSWERS_COPY}
        hasFilters={s.hasFilters}
        onClearFilters={s.clearFilters}
        empty={{
          icon: <ThumbsDown className="size-8" />,
          title: L.emptyTitle,
          description: L.emptyDescription,
        }}
        pageSize={s.pageSize}
        onPageChange={s.goToPage}
        onPageSizeChange={s.changePageSize}
        stickyHeader
        emptyInTable
      />
    </div>
  );
}

/**
 * Câu trả lời của trợ lý bị người dùng chấm (contract §5.1) — để quản trị đọc và chép thành ca kiểm thử của
 * `golden-set.json`. Cờ `ASSISTANT_UI` tắt → không render gì, không lệnh mạng nào. Không quyết ai có quyền: chỉ gate
 * theo mã `assistant-feedback:READ` do BE cấp.
 */
export function MarkedAnswerList() {
  const flagOn = useAssistantUi();
  if (!flagOn) return null;
  // Backend phải re-check: endpoint có `@RequiresPermission` riêng, gate này chỉ là UX
  return (
    <PermissionBoundary permissions={[ASSISTANT_PERMISSIONS.feedbackRead]} variant="list">
      <MarkedAnswerListContent />
    </PermissionBoundary>
  );
}
