"use client";

import { useId, useState } from "react";
import { Loader2 } from "lucide-react";

import {
  LOAD_ESTIMATE_LABELS,
  LOAD_ESTIMATE_LIMITS,
  LOAD_ESTIMATE_SELECTION_MODES,
  VEHICLE_TYPE_KIND,
  VEHICLE_TYPE_KIND_LABELS,
} from "@/constants";
import { formatNumber } from "@/lib/format";
import { vehicleTypeName } from "@/lib/domain/vehicle-type-name";
import { sortVehicleTypes } from "@/features/load-planning/lib/vehicle-type-fit";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { MoreToggle } from "@/components/shared/MoreToggle";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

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
 * `LOAD_ESTIMATE_LIMITS.vehicleTypesMax` loại (BE `@Size(max = 20)`). Dùng chung ước tính của đơn và "Ước tính thử", dáng
 * như màn Lập kế hoạch xếp xe: loại container gom sau "Xem thêm n loại ▾" (loại đã chọn luôn hiện), cách chọn xe là một hàng
 * nút kèm MỘT dòng giải thích; ô tick là `Checkbox` chung, không khung bao ngoài. Cần `fulfillment-load-estimates:CREATE` —
 * cha quyết có render không.
 */
export function EstimateControls<M extends string>(props: EstimateControlsProps<M>) {
  const L = LOAD_ESTIMATE_LABELS.controls;
  const run = props.runLabels ?? L;
  const { selectedIds, vehicleTypes } = props;
  const atMax = selectedIds.length >= LOAD_ESTIMATE_LIMITS.vehicleTypesMax;
  const [expanded, setExpanded] = useState(false);
  // Loại đã từng được chọn: giữ hiện cả khi người dùng bỏ chọn (thẻ không biến mất khi vừa bấm)
  const [pinned, setPinned] = useState<ReadonlySet<string>>(new Set());
  const listId = useId();
  // Điều chỉnh state ngay khi render (react.dev "adjusting state on prop change"): loại vừa được chọn thì ghim
  const unpinned = selectedIds.filter((id) => !pinned.has(id));
  if (unpinned.length > 0) setPinned(new Set([...pinned, ...unpinned]));

  const toggle = (id: string, checked: boolean) =>
    props.onSelectedChange(checked ? [...selectedIds, id] : selectedIds.filter((x) => x !== id));

  const sorted = vehicleTypes ? sortVehicleTypes(vehicleTypes) : [];
  const hidden = expanded
    ? []
    : sorted.filter(
        (type) =>
          type.kind === VEHICLE_TYPE_KIND.CONTAINER &&
          !selectedIds.includes(type.vehicleTypeId) &&
          !pinned.has(type.vehicleTypeId),
      );
  const shown = sorted.filter((type) => !hidden.includes(type));

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="m-0 min-w-0 space-y-1 border-0 p-0">
        <legend className={FIELD_LABEL_CLASS}>{L.vehicleTypes}</legend>
        <p className="text-ink-tertiary text-xs">{L.vehicleTypesHint}</p>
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
        <ul
          id={listId}
          className="grid grid-cols-1 items-stretch gap-2 pt-1 sm:grid-cols-2 xl:grid-cols-3"
        >
          {shown.map((type) => {
            const checked = selectedIds.includes(type.vehicleTypeId);
            const name = vehicleTypeName(type);
            const id = `estimate-vehicle-type-${type.vehicleTypeId}`;
            return (
              <li key={type.vehicleTypeId}>
                <label
                  htmlFor={id}
                  className="border-border-default bg-bg-surface hover:bg-bg-subtle flex h-full cursor-pointer items-start gap-2 rounded-[var(--r-sm)] border p-2.5 text-[0.8125rem]"
                >
                  <Checkbox
                    id={id}
                    checked={checked}
                    disabled={!checked && atMax}
                    onCheckedChange={(next) => toggle(type.vehicleTypeId, next === true)}
                  />
                  <span className="min-w-0">
                    <span className="text-ink-primary block font-medium">{name}</span>
                    <span className="text-ink-tertiary block text-xs">
                      {type.code} · {KIND_LABEL(type.kind)} · {formatNumber(type.maxPayloadKg)} kg
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        {(hidden.length > 0 || expanded) && (
          <MoreToggle
            className="mt-1"
            label={L.moreTypes(hidden.length)}
            openLabel={L.fewerTypes}
            open={expanded}
            onOpenChange={setExpanded}
            controls={listId}
          />
        )}
        {atMax && <p className="text-warning-ink mt-1 text-xs">{L.tooManyTypes}</p>}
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
