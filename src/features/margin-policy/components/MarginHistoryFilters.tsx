"use client";

import { MARGIN_POLICY_LABELS as L } from "@/constants/labels-margin-policy";
import { MARGIN_LAYER_LABELS } from "@/constants/labels-quote-costing";
import { MARGIN_LAYERS } from "@/constants/quote-costing";

import { todayIso } from "@/lib/format/date-input";

import { Button } from "@/components/ui/button";
import {
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { DatePicker } from "@/components/shared/DatePicker";
import { FormField } from "@/components/shared/FormField";
import { FormSelect } from "@/components/shared/FormSelect";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";

import { changeFilterActive } from "../selectors";

import type { useHistoryFilter } from "./useHistoryFilter";

const ALL = "ALL";

/** Layer and Vietnam days of the history (BE `layer`, `from`, `to`). */
export function MarginHistoryFilters({ state }: { state: ReturnType<typeof useHistoryFilter> }) {
  const { filter } = state;
  const today = todayIso();
  return (
    <div className="mb-3 flex flex-wrap items-end gap-3">
      <FormField id="margin-history-layer" label={L.layer}>
        <FormSelect
          value={filter.layer ?? ALL}
          onValueChange={(v) => state.setLayer(MARGIN_LAYERS.find((layer) => layer === v) ?? null)}
        >
          <SelectTrigger id="margin-history-layer" className={`${FORM_SELECT_CLASS} sm:w-44`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{L.allLayers}</SelectItem>
            {MARGIN_LAYERS.map((layer) => (
              <SelectItem key={layer} value={layer}>
                {MARGIN_LAYER_LABELS[layer]}
              </SelectItem>
            ))}
          </SelectContent>
        </FormSelect>
      </FormField>
      <FormField id="margin-history-from" label={L.fromDay}>
        <DatePicker
          id="margin-history-from"
          quickKind="past"
          clearable
          value={filter.from}
          max={filter.to || today}
          onChange={state.setFrom}
        />
      </FormField>
      <FormField id="margin-history-to" label={L.toDay}>
        <DatePicker
          id="margin-history-to"
          quickKind="past"
          clearable
          value={filter.to}
          min={filter.from || undefined}
          max={today}
          onChange={state.setTo}
        />
      </FormField>
      {changeFilterActive(filter) && (
        <Button variant="outline" onClick={state.clear}>
          {L.clearFilters}
        </Button>
      )}
    </div>
  );
}
