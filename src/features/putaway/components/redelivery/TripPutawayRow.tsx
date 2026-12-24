"use client";

import { Loader2 } from "lucide-react";

import {
  PUTAWAY_EXECUTE_LABELS,
  PUTAWAY_ROW_STATE_TONE,
  PUTAWAY_ROW_STATES,
  PUTAWAY_TRIP_LABELS,
} from "@/constants";
import { binOptionLabel, formatM3 } from "@/features/putaway/redelivery-selectors";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { CELL } from "@/components/shared/column-helpers";
import { StatusDot } from "@/components/shared/StatusDot";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { Button } from "@/components/ui/button";

import { TripCartonFit } from "./TripCartonFit";

import type { BinOption, CartonBinOptions, PutawayTripCarton } from "@/features/putaway/types";
import type { PutawayRowState } from "@/features/putaway/redelivery-selectors";

const L = PUTAWAY_EXECUTE_LABELS;
const MONO = "font-[family-name:var(--font-mono)] tabular-nums";

/**
 * Một dòng LPN cần cất: mã, trạng thái, ô kệ đích kèm chỗ trống (dropdown — mặc định ô kệ BE gợi ý khi bắt đầu đi), thể
 * tích + kích thước thùng và nút "Cất hàng". Không có ô kệ hợp lệ → báo rõ, khoá nút. Thùng đã cất thì chỉ còn xem.
 * `editable` = chủ chuyến, chuyến đang đi (gate ở `tripActions`).
 */
export function TripPutawayRow({
  carton,
  options,
  chosen,
  state,
  error,
  editable,
  disabled,
  onChoose,
  onPutAway,
}: {
  carton: PutawayTripCarton;
  options: CartonBinOptions | undefined;
  chosen: BinOption | null;
  state: PutawayRowState;
  error: string | null;
  editable: boolean;
  disabled: boolean;
  onChoose: (locationCode: string) => void;
  onPutAway: () => void;
}) {
  // Cột cố định (trừ SKU · lô) để mọi dòng thẳng cột — mỗi `li` là một lưới riêng
  // Hàng kiểu danh sách Vercel (như "Thùng trên xe"): LPN · SKU + lô · trạng thái · ô kệ · cỡ thùng + 3D · nút
  const done = state === "PLACED" || state === "RETURNED";
  const carton3 = formatM3(options?.cartonVolumeM3);
  const list = options?.options ?? [];
  return (
    <li className="hover:bg-bg-muted/40 grid gap-3 px-4 py-3 md:grid-cols-[10rem_minmax(0,1fr)_6rem_15.5rem_12.5rem_5rem] md:items-center">
      <span className={`${CELL.sku} truncate`}>{carton.lpn}</span>
      <span className="flex min-w-0 flex-col">
        <span className={`${CELL.ref} [overflow-wrap:anywhere]`}>{carton.sku}</span>
        {carton.lotNumber && (
          <span className="text-ink-tertiary text-xs">
            {PUTAWAY_TRIP_LABELS.cart.lot(carton.lotNumber)}
          </span>
        )}
      </span>
      <StatusDot
        domain="move"
        status={PUTAWAY_ROW_STATE_TONE[state]}
        label={PUTAWAY_ROW_STATES[state]}
      />
      <div className="min-w-0">
        {/* BE bỏ thùng vừa cất khỏi /bin-options trước khi chi tiết chuyến kịp tải lại → thùng vắng trong danh sách
            chỉ là đang cập nhật, hiện ô kệ gán như thùng đã xong; "không có ô kệ" chỉ khi BE trả thùng với danh sách rỗng */}
        {done || !editable || !options ? (
          <span className={`text-ink-secondary text-[0.8125rem] ${MONO}`}>
            {carton.assignedLocationCode ?? L.unknown}
          </span>
        ) : list.length === 0 ? (
          <p role="status" className="text-warning-ink text-xs">
            {L.noBin}
          </p>
        ) : (
          <Select
            value={chosen?.locationCode ?? ""}
            onValueChange={(code) => code && code !== chosen?.locationCode && onChoose(code)}
            disabled={disabled}
          >
            <SelectTrigger
              aria-label={L.binLabel(carton.lpn)}
              className={`${FORM_SELECT_CLASS} ${MONO}`}
            >
              <SelectValue placeholder={L.binPlaceholder} />
            </SelectTrigger>
            <SelectContent>
              {list.map((option) => (
                <SelectItem key={option.locationCode} value={option.locationCode}>
                  {binOptionLabel(option)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      <TripCartonFit
        taskId={carton.putawayTaskId}
        lpn={carton.lpn}
        locationCode={done ? null : (chosen?.locationCode ?? null)}
        volume={done || !carton3 ? L.unknown : L.cartonVolume(carton3)}
      />
      <div className="flex flex-col items-start gap-1 md:items-end">
        {editable && !done && (
          <Button
            type="button"
            // Nút viền: nút nền đậm của trang là "Cất toàn bộ"
            variant="outline"
            size="sm"
            aria-label={L.putAwayOf(carton.lpn)}
            disabled={disabled || chosen === null}
            onClick={onPutAway}
          >
            {state === "PROCESSING" && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {state === "FAILED" ? L.retry : L.putAway}
          </Button>
        )}
        {error && (
          <p role="alert" className="text-danger max-w-56 text-xs md:text-right">
            {error}
          </p>
        )}
      </div>
    </li>
  );
}
