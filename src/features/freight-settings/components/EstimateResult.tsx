import { SETTINGS_LABELS as L } from "@/constants/labels-settings";
import { PRICING_COLUMNS as C, PRICING_PAGES as PAGES } from "@/constants/settings-table";

import { formatMoney } from "@/lib/format/money";

import { SettingsTable } from "@/components/shared/SettingsTable";
import { CELL } from "@/components/shared/column-helpers";

import type { Estimate } from "../distance-types";

interface EstimateResultProps {
  estimate: Estimate;
}

export function EstimateResult({ estimate }: EstimateResultProps) {
  return (
    <div className="space-y-3" aria-live="polite">
      <p role="status">
        {estimate.bandChosenByHand
          ? L.manual
          : estimate.distanceStatus
            ? L.statuses[estimate.distanceStatus]
            : L.unknown}
      </p>
      {estimate.distanceKm !== null && (
        <p>
          {L.distance}: {estimate.distanceKm} · {L.band}: {estimate.bandCode}
        </p>
      )}
      {estimate.total !== null && (
        <>
          <p className="font-medium tabular-nums">
            {L.total}: {formatMoney(estimate.total, "VND")}
          </p>
          <SettingsTable
            rows={estimate.batches}
            pageKey={PAGES.estimateBatches}
            rowKey={(r) => String(r.batchNo)}
            caption={L.batches}
            columns={[
              {
                key: C.batchNo,
                header: L.batches,
                cell: (r) => <span className={CELL.name}>{L.batchLabel(r.batchNo)}</span>,
              },
              {
                key: C.volumeM3,
                header: L.volume,
                align: "right",
                cell: (r) => <span className={CELL.number}>{r.volumeM3}</span>,
              },
              {
                key: C.breakdown,
                header: L.fee,
                cell: (r) => (
                  <div className={`${CELL.text} space-y-1 tabular-nums`}>
                    <p>
                      {L.dropFee}: {formatMoney(r.dropFee, "VND")}
                    </p>
                    <p>
                      {L.volumeFee}: {formatMoney(r.volumeFee, "VND")}
                    </p>
                    <p>
                      {L.extraKmFee}: {formatMoney(r.extraKmFee, "VND")}
                    </p>
                    <p>
                      {L.subtotal}: {formatMoney(r.subtotal, "VND")}
                    </p>
                    {r.minimumApplied && <p>{L.minimumApplied}</p>}
                  </div>
                ),
              },
              {
                key: C.fee,
                header: L.total,
                align: "right",
                cell: (r) => <span className={CELL.number}>{formatMoney(r.fee, "VND")}</span>,
              },
            ]}
          />
        </>
      )}
    </div>
  );
}
