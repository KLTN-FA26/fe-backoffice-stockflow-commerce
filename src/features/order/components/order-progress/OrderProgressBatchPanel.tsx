import { ORDER_PROGRESS_LABELS as L } from "@/constants/labels-progress";

import { DetailPanel } from "@/components/shared/DetailPanel";
import { ProgressSteps } from "@/components/shared/ProgressSteps";
import { StatusTag } from "@/components/shared/StatusTag";

import { batchStateLabel, batchWindowText, orderStepView } from "../../order-progress-selectors";

import type { OrderProgressBatch } from "../../order-progress-schemas";

/** Một đợt giao: tên đợt, cửa sổ giao, trạng thái đợt, cờ trễ, rồi mười bước. Chỉ đọc — không nút thao tác. */
export function OrderProgressBatchPanel({ batch }: { batch: OrderProgressBatch }) {
  const title = L.batch(batch.seq);
  const window = batchWindowText(batch);
  const state = batchStateLabel(batch.state);
  return (
    <DetailPanel
      title={title}
      description={window ? `${L.window} ${window}` : undefined}
      actions={
        state || batch.late ? (
          <div className="flex items-center gap-1.5">
            {state && <StatusTag>{state}</StatusTag>}
            {batch.late && <StatusTag tone="danger">{L.late}</StatusTag>}
          </div>
        ) : undefined
      }
    >
      <ProgressSteps
        label={L.ariaSteps(title)}
        steps={batch.steps.map((step) => {
          const view = orderStepView(step);
          return {
            key: view.key,
            label: view.label,
            state: view.state,
            alert: view.alert,
            detail: view.lines.length
              ? view.lines.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))
              : undefined,
          };
        })}
      />
    </DetailPanel>
  );
}
