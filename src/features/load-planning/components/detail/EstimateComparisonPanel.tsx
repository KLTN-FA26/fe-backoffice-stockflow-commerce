import { LOAD_PLAN_ESTIMATE_FLAG_LABELS, UI_LABELS } from "@/constants";
import { knownFlags } from "@/features/load-planning/reconciliation-schemas";
import { Alert } from "@/components/shared/Alert";

import { Counts, Measures } from "./EstimateTables";

import type { EstimateComparison } from "@/features/load-planning/plan-types";

const R = UI_LABELS.loadPlan.detail.reconciliation;

/**
 * So kế hoạch với ước lượng HIỆN HÀNH của từng đơn (BE `vsEstimate`): chỉ để tham khảo (không chặn chốt) — cờ chênh lệch
 * hiện như cảnh báo mềm. Số xe chỉ so khi kế hoạch có một đơn; kế hoạch nhiều đơn chỉ liệt kê số xe mỗi ước lượng cần.
 */
export function EstimateComparisonPanel({ vs }: { vs: EstimateComparison | null | undefined }) {
  if (!vs) return <p className="text-ink-tertiary text-sm">{R.noEstimate}</p>;
  // "Chưa có ước lượng" là chuyện đơn nào chưa so được, nói bằng MỘT dòng xám — không phải chênh lệch nên không có hộp cam
  const deviations = knownFlags(vs.flags).filter((flag) => flag !== "NO_ESTIMATE");
  const compared = vs.estimateIds.length > 0;
  return (
    <div className="space-y-3">
      {deviations.length > 0 && (
        <ul className="space-y-1.5">
          {deviations.map((flag) => (
            <li key={flag}>
              <Alert tone="warning">{LOAD_PLAN_ESTIMATE_FLAG_LABELS[flag]}</Alert>
            </li>
          ))}
        </ul>
      )}
      {compared && deviations.length === 0 && <Alert tone="info">{R.noFlags}</Alert>}
      {vs.notEstimated.length > 0 && (
        <p className="text-ink-tertiary text-sm">{R.notEstimated(vs.notEstimated.length)}</p>
      )}
      {/* Không đơn nào có ước lượng: BE bỏ thể tích / khối lượng / từng dòng, chỉ còn cờ NO_ESTIMATE */}
      {compared && (
        <>
          {(vs.volumeMm3 || vs.weightKg) && (
            <div className="border-border-default overflow-x-auto rounded border">
              <Measures vs={vs} />
            </div>
          )}
          <div className="border-border-default overflow-x-auto rounded border">
            {vs.vehiclesCompared ? (
              <Counts
                head={R.vehiclesByType}
                rows={vs.vehiclesByType.map((v) => ({ key: v.code, label: v.code, ...v }))}
              />
            ) : (
              <p className="text-ink-tertiary p-3 text-xs">{R.vehiclesNotCompared}</p>
            )}
          </div>
          {vs.cartonsByLine.length > 0 && (
            <div className="border-border-default overflow-x-auto rounded border">
              <Counts
                head={R.cartons}
                rows={vs.cartonsByLine.map((line) => ({
                  key: line.orderLineId,
                  label: line.sku,
                  estimated: line.estimated,
                  actual: line.actual,
                }))}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
