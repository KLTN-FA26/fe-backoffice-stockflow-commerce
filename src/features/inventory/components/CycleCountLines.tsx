"use client";

import { parseAsString, useQueryStates } from "nuqs";
import { useState } from "react";

import {
  CYCLE_COUNT_LABELS,
  CYCLE_COUNT_LIMITS,
  CYCLE_COUNT_LINE_STATE,
} from "@/constants/cycle-count";

import { Alert } from "@/components/shared/Alert";
import {
  ColumnFilterButton,
  HeaderOptionFilter,
  withHeaderFilters,
} from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";

import { cycleCountActionError } from "../cycle-count-errors";
import { useCountCycleCountLine } from "../cycle-count-mutations";
import { filterLines, showsBooks } from "../cycle-count-selectors";
import { buildLineColumns } from "./cycle-count-line-columns";

import type { CountLineInput, CycleCount, CycleCountLine } from "../cycle-count-types";

const L = CYCLE_COUNT_LABELS;
/** Lọc cột của bảng dòng trên URL (state-persistence) — khoá riêng, không đụng bộ lọc danh sách phiếu. */
const FILTERS = {
  location: parseAsString.withDefault(""),
  lpn: parseAsString.withDefault(""),
  sku: parseAsString.withDefault(""),
  lot: parseAsString.withDefault(""),
  state: parseAsString.withDefault(""),
};
type LineFilterState = Record<keyof typeof FILTERS, string | null>;
const URL_KEYS = {
  location: "clLocation",
  lpn: "clLpn",
  sku: "clSku",
  lot: "clLot",
  state: "clState",
};
const STATE_OPTIONS = Object.values(CYCLE_COUNT_LINE_STATE).map((value) => ({
  value,
  label: L.lineState[value],
}));
const TEXT_FILTERS = [
  ["location", L.location],
  ["lpn", L.lpn],
  ["sku", L.sku],
  ["lot", L.lot],
] as const;

interface CycleCountLinesProps {
  count: CycleCount;
  canCount: boolean;
  recount: { enabled: boolean; selectable: ReadonlySet<string>; selected: ReadonlySet<string> };
  onToggleRecount: (line: CycleCountLine) => void;
}

/** Mỗi dòng một thùng LPN (docs 20 §4.2 a2). Không có ô nhập số lượng — chỉ có mặt / không thấy (BR-14). */
export function CycleCountLines({
  count,
  canCount,
  recount,
  onToggleRecount,
}: CycleCountLinesProps) {
  const [f, setF] = useQueryStates(FILTERS, { urlKeys: URL_KEYS });
  const rows = filterLines(count.lines, f);
  const filtering = Object.values(f).some(Boolean);
  const filters = {
    ...Object.fromEntries(
      TEXT_FILTERS.map(([key, label]) => [
        key,
        <ColumnFilterButton
          key={key}
          label={label}
          value={f[key]}
          placeholder={L.columnSearch(label)}
          onChange={(value) => void setF({ [key]: value || null } as Partial<LineFilterState>)}
        />,
      ]),
    ),
    counted: (
      <HeaderOptionFilter
        label={L.counted}
        value={f.state || null}
        options={STATE_OPTIONS}
        onChange={(value) => void setF({ state: value })}
        searchPlaceholder={L.statusSearch}
        emptyLabel={L.statusEmpty}
      />
    ),
  };
  const countLine = useCountCycleCountLine(count.id);
  const [error, setError] = useState<string | null>(null);
  const [busyLineId, setBusyLineId] = useState<string | null>(null);
  const mark = async (line: CycleCountLine, input: CountLineInput) => {
    if (busyLineId) return;
    setBusyLineId(line.id);
    setError(null);
    try {
      await countLine.mutateAsync({ lineId: line.id, input });
    } catch (failure: unknown) {
      setError(cycleCountActionError(failure).detail);
    } finally {
      setBusyLineId(null);
    }
  };
  const columns = buildLineColumns({
    warehouseCode: count.warehouseCode,
    showBooks: showsBooks(count.lines),
    showAdjustments: count.lines.some((line) => (line.adjustments ?? []).length > 0),
    canCount,
    busyLineId,
    onMissing: (line) => void mark(line, { found: false }),
    onFound: (line) => {
      if (line.lpn) void mark(line, { found: true, lpn: line.lpn });
    },
    recount,
    onToggleRecount,
  });
  return (
    <section className="space-y-[var(--el-gap)]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-ink-primary text-sm font-semibold">{L.lines}</h2>
        {canCount && <p className="text-ink-tertiary text-[0.8125rem]">{L.checkHint}</p>}
      </div>
      {error && (
        <div role="alert">
          <Alert tone="danger">{error}</Alert>
        </div>
      )}
      <DataTable
        stickyHeader
        columns={withHeaderFilters(columns, filters)}
        data={rows}
        rowKey={(line) => line.id}
        caption={L.lines}
        emptyState={filtering ? L.linesNoMatch : undefined}
        pageSize={CYCLE_COUNT_LIMITS.maxLines}
        pageSizeOptions={[CYCLE_COUNT_LIMITS.maxLines]}
      />
    </section>
  );
}
