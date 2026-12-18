import { DESIGN_ROUND_LABELS, DESIGN_SALES_REVIEW_LABELS as S } from "@/constants";

import { forwardOutcomeMessage } from "@/features/design-review/sales-selectors";

import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";

import { ROUND_DETAIL_LABELS as L } from "../copy";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ReviewRound, SalesForwardOutcome } from "@/features/design-review/types";

const OUTCOME_LABEL = {
  FORWARDED: S.resultForwarded,
  NOT_FORWARDED: S.resultNotForwarded,
  SKIPPED: S.resultSkipped,
} as const;

/**
 * Kết quả lần chuyển duyệt vừa chạy, theo từng bản (FE-02 §B6). `NOT_FORWARDED` hiện lý do tiếng Việt chữ đỏ theo mã
 * (`DESIGN_FILES_OUTDATED` → trả lại cho khách xuất lại), không hiện mã lỗi thô (backoffice-erp-ui B17).
 */
export function SalesForwardResult({
  result,
  round,
}: {
  result: readonly SalesForwardOutcome[];
  round: ReviewRound;
}) {
  const names = new Map(round.designs.map((entry) => [entry.designId, entry.design?.name]));
  const columns: ColumnDef<SalesForwardOutcome>[] = [
    {
      key: "design",
      header: L.colDesign,
      cell: (row) => (
        <span className="text-ink-primary font-medium">
          {names.get(row.designId) ?? DESIGN_ROUND_LABELS.unnamedDesign}
        </span>
      ),
    },
    {
      key: "outcome",
      header: L.colOutcome,
      cell: (row) => <span className="font-medium">{OUTCOME_LABEL[row.outcome]}</span>,
    },
    {
      key: "message",
      header: L.colMessage,
      cell: (row) =>
        row.outcome === "NOT_FORWARDED" ? (
          <span className="text-danger">{forwardOutcomeMessage(row, S.notForwardedFallback)}</span>
        ) : (
          <span className="text-ink-tertiary">—</span>
        ),
    },
  ];

  return (
    <DetailPanel
      title={S.resultTitle}
      count={result.length}
      description={S.resultDescription}
      flush
      className="mb-5"
    >
      <DataTable
        className="rounded-none border-0 shadow-none"
        data={[...result]}
        columns={columns}
        rowKey={(row) => row.designId}
        pageSize={20}
      />
    </DetailPanel>
  );
}
