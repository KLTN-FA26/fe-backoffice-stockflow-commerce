"use client";

import { Loader2 } from "lucide-react";

import {
  LOAD_ESTIMATE_LABELS,
  LOAD_ESTIMATE_LIMITS,
  LOAD_ESTIMATE_SELECTION_MODES,
  VEHICLE_TYPE_KIND_LABELS,
} from "@/constants";
import { formatNumber } from "@/lib/format";
import { sortVehicleTypes } from "@/features/load-planning/lib/vehicle-type-fit";
import { Button } from "@/components/ui/button";

import { SelectionModeField } from "./SelectionModeField";

import type { EstimateVehicleType } from "../../estimate-types";
import type { SelectionModeOption } from "./SelectionModeField";

export type SelectionMode = (typeof LOAD_ESTIMATE_SELECTION_MODES)[number];

/** Hai chế độ của ước tính một đơn (BE `LoadEstimateRequest.selectionMode`). */
export const ESTIMATE_MODE_OPTIONS: readonly SelectionModeOption<SelectionMode>[] =
  LOAD_ESTIMATE_SELECTION_MODES.map((mode) => ({
    value: mode,
    label: LOAD_ESTIMATE_LABELS.controls.modes[mode],
    hint: LOAD_ESTIMATE_LABELS.controls.modeHints[mode],
  }));

interface EstimateControlsProps<M extends string> {
  /** Loại xe đang dùng; `undefined` khi chưa tải xong. */
  vehicleTypes: readonly EstimateVehicleType[] | undefined;
  vehicleTypesState: "loading" | "error" | "ready";
  onRetryVehicleTypes: () => void;
  selectedIds: readonly string[];
  onSelectedChange: (ids: string[]) => void;
  mode: M;
  onModeChange: (mode: M) => void;
  /** Các chế độ được chọn: `ESTIMATE_MODE_OPTIONS` cho ước tính một đơn, năm chế độ cho ước tính thử. */
  modeOptions: readonly SelectionModeOption<M>[];
  onRun: () => void;
  isPending: boolean;
  /** Lý do chưa chạy được (vd chưa chọn kho) — nút khoá và nêu lý do. */
  blockedReason: string | null;
  hasResult: boolean;
  /** Nhãn nút chạy khi màn không phải "Ước tính" của đơn (vd "Chạy thử"); mặc định nhãn của ước tính. */
  runLabels?: { run: string; rerun: string; running: string };
}

const KIND_LABEL = (kind: string): string =>
  Object.hasOwn(VEHICLE_TYPE_KIND_LABELS, kind)
    ? VEHICLE_TYPE_KIND_LABELS[kind as keyof typeof VEHICLE_TYPE_KIND_LABELS]
    : kind;

/**
 * Chọn loại xe (nhiều) + cách chọn xe, rồi "Ước tính". Không chọn loại nào = mọi loại đang dùng (BE). Tối đa
 * `LOAD_ESTIMATE_LIMITS.vehicleTypesMax` loại (BE `@Size(max = 20)`). Hai nhóm là checkbox / radio gốc: bàn phím và
 * trình đọc màn hình dùng được, không cần dropdown. Cần `fulfillment-load-estimates:CREATE` — cha quyết có render không.
 */
export function EstimateControls<M extends string>(props: EstimateControlsProps<M>) {
  const L = LOAD_ESTIMATE_LABELS.controls;
  const run = props.runLabels ?? L;
  const { selectedIds, vehicleTypes } = props;
  const atMax = selectedIds.length >= LOAD_ESTIMATE_LIMITS.vehicleTypesMax;

  const toggle = (id: string, checked: boolean) =>
    props.onSelectedChange(checked ? [...selectedIds, id] : selectedIds.filter((x) => x !== id));

  return (
    <div className="border-border-default flex flex-col gap-4 rounded border p-3">
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="text-[0.8125rem] font-medium">{L.vehicleTypes}</legend>
        <p className="text-ink-tertiary mt-0.5 text-xs">
          {L.vehicleTypesHint(LOAD_ESTIMATE_LIMITS.vehicleTypesMax)}
        </p>
        {props.vehicleTypesState === "loading" && (
          <p className="text-ink-tertiary mt-2 text-xs">{L.vehicleTypesLoading}</p>
        )}
        {props.vehicleTypesState === "error" && (
          <p role="alert" className="text-danger mt-2 text-xs">
            {L.vehicleTypesFailed}{" "}
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0"
              onClick={props.onRetryVehicleTypes}
            >
              {LOAD_ESTIMATE_LABELS.current.retry}
            </Button>
          </p>
        )}
        {props.vehicleTypesState === "ready" && vehicleTypes?.length === 0 && (
          <p className="text-ink-tertiary mt-2 text-xs">{L.vehicleTypesEmpty}</p>
        )}
        <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {(vehicleTypes ? sortVehicleTypes(vehicleTypes) : []).map((type) => {
            const checked = selectedIds.includes(type.vehicleTypeId);
            return (
              <label
                key={type.vehicleTypeId}
                className="border-border-default hover:bg-bg-muted flex h-full cursor-pointer items-start gap-2 rounded-[var(--r-sm)] border px-2.5 py-1.5"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={!checked && atMax}
                  onChange={(event) => toggle(type.vehicleTypeId, event.target.checked)}
                  className="accent-ink-primary mt-0.5"
                />
                <span className="min-w-0 text-[0.8125rem]">
                  <span className="text-ink-primary block font-medium">{type.name}</span>
                  <span className="text-ink-tertiary block text-xs">
                    {type.code} · {KIND_LABEL(type.kind)} · {formatNumber(type.maxPayloadKg)} kg
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        {atMax && <p className="text-warning mt-1 text-xs">{L.tooManyTypes}</p>}
      </fieldset>

      <SelectionModeField<M>
        legend={L.selectionMode}
        name="estimate-selection-mode"
        options={props.modeOptions}
        value={props.mode}
        onChange={props.onModeChange}
      />

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          size="sm"
          onClick={props.onRun}
          disabled={props.isPending || props.blockedReason !== null}
        >
          {props.isPending && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
          {props.isPending ? run.running : props.hasResult ? run.rerun : run.run}
        </Button>
        {props.blockedReason && <p className="text-ink-tertiary text-xs">{props.blockedReason}</p>}
      </div>
    </div>
  );
}
