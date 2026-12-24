"use client";

import { cn } from "cn";

import { UI_LABELS } from "@/constants";
import { formatNumber, formatPercent } from "@/lib/format";
import { comparePreview, isRowChanged } from "@/features/load-planning/plan-selectors";
import { Alert } from "@/components/shared/Alert";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { CELL } from "@/components/shared/column-helpers";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import type { CompareRow } from "@/features/load-planning/plan-selectors";
import type { PlanDetail } from "@/features/load-planning/plan-types";
import type { Layout } from "@/features/load-planning/types";
import type { PlanPreviewState, PreviewView } from "./usePlanPreview";

const P = UI_LABELS.loadPlan.preview;

const PRIMARY = "bg-brand text-ink-inverse hover:bg-brand-hover hover:text-ink-inverse";

function rowLabel(row: CompareRow): string {
  switch (row.id) {
    case "vehicles":
      return P.vehicles;
    case "vehicleType":
      return row.name;
    case "placed":
      return P.placed;
    case "unplaced":
      return P.unplaced;
    case "volumeFill":
      return P.volumeFill;
    case "vehiclePieces":
      return P.vehicleRow(row.seq, P.vehiclePieces);
    case "vehicleVolumeFill":
      return P.vehicleRow(row.seq, P.vehicleVolumeFill);
    case "vehicleWeightFill":
      return P.vehicleRow(row.seq, P.vehicleWeightFill);
  }
}

function cellText(value: number | null, unit: CompareRow["unit"]): string {
  if (value === null) return P.none;
  if (unit === "ratio") return formatPercent(value, 1);
  // `volumeFillPct` của BE đã là % (0..100)
  if (unit === "percent") return formatPercent(value / 100, 1);
  return formatNumber(value);
}

/**
 * Khung "Kết quả chưa lưu" (XEP-THU), dưới thẻ đầu trang: bảng đối chiếu bản đang lưu với kết quả mới, nút "Lưu kết quả này"
 * (chính) và "Bỏ, giữ bản cũ", chuyển xem giữa hai bản. Cũ (kế hoạch đã đổi) hoặc hết hạn: cảnh báo, ẩn nút lưu, chỉ còn
 * "Tính lại" và "Bỏ".
 */
export function PlanPreviewBanner({
  state,
  saved,
  savedLayouts,
}: {
  state: PlanPreviewState;
  saved: PlanDetail;
  savedLayouts: readonly Layout[] | undefined;
}) {
  const { preview } = state;
  if (!preview) return null;
  const outdated = state.stale || state.expired;
  const rows = comparePreview({ plan: saved, layouts: savedLayouts }, preview);
  const busy = state.saving || state.running;
  return (
    <section aria-label={P.title} className="space-y-3">
      <Alert tone={outdated ? "warning" : "info"} title={P.title}>
        {state.stale ? P.stale : state.expired ? P.expired : null}
        {!outdated && preview.kind === "PLAN_WITH_INPUTS" && P.inputsNote}
      </Alert>
      {state.saveError && <Alert tone="danger">{state.saveError}</Alert>}
      <Table aria-label={P.compareAria}>
        <TableHeader>
          <TableRow>
            <TableHead />
            <TableHead className="text-right">{P.colSaved}</TableHead>
            <TableHead className="text-right">{P.colPreview}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const changed = isRowChanged(row);
            return (
              <TableRow key={`${row.id}-${"name" in row ? row.name : "seq" in row ? row.seq : ""}`}>
                <TableCell className={CELL.text}>{rowLabel(row)}</TableCell>
                <TableCell className={`text-right ${CELL.name} tabular-nums`}>
                  {cellText(row.saved, row.unit)}
                </TableCell>
                <TableCell
                  className={cn("text-right tabular-nums", CELL.name, changed && "font-semibold")}
                >
                  {cellText(row.preview, row.unit)}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl<PreviewView>
          label={P.viewAria}
          value={state.view}
          onChange={state.setView}
          options={[
            { value: "preview", label: P.viewPreview },
            { value: "saved", label: P.viewSaved },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          {outdated ? (
            <Button
              type="button"
              size="sm"
              className={PRIMARY}
              disabled={busy}
              onClick={state.retry}
            >
              {P.retry}
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              className={PRIMARY}
              disabled={busy}
              onClick={() => void state.accept()}
            >
              {state.saving ? P.saving : P.save}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={state.saving}
            onClick={state.discard}
          >
            {P.discard}
          </Button>
        </div>
      </div>
    </section>
  );
}
