"use client";

import { ArrowRightLeft, PackageOpen, X } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { formatFixed, formatPercent } from "@/lib/format";
import { ActionTrigger } from "@/components/shared/ObjectActions";
import { SplitActions } from "@/components/shared/SplitActions";
import { Button } from "@/components/ui/button";

import { cannotTake, kitRefs, peerRefs, vehicleRoom } from "../../editor/selectors";

import { NudgePad } from "./NudgePad";
import { RotateGrid } from "./RotateGrid";

import type { LayoutOrientation } from "@/constants";
import type { Axis, EditVehicle } from "../../editor/types";

const S = UI_LABELS.loadPlan.editor.selection;

export interface SelectionPanelProps {
  vehicle: EditVehicle;
  /** Các xe khác — đích của "Chuyển sang xe". */
  otherVehicles: readonly EditVehicle[];
  selected: readonly string[];
  /** Vi phạm của các kiện đang chọn (đã dịch) — kiện đang chọn tô cam nên lỗi phải hiện ở đây. */
  ruleLabels: readonly string[];
  /** Bước nhích (mm); `Infinity` = sát cạnh. */
  step: number;
  onStep: (step: number) => void;
  onNudge: (axis: Axis, dir: -1 | 1) => void;
  onRotate: (orientation: LayoutOrientation) => void;
  onToTray: () => void;
  onMoveToVehicle: (seq: number) => void;
  onSelectPeers: () => void;
  onSelectKit: () => void;
  onDeselect: () => void;
}

/** "Xe #2 · còn 450 kg · trống 35%" hoặc "Xe #2 · vượt tải trọng" — xe không nhận được thì nói rõ vì sao. */
function roomText(target: EditVehicle, blocked: "weight" | "volume" | null): string {
  const room = vehicleRoom(target);
  const capacity = target.innerMm.l * target.innerMm.w * target.innerMm.h;
  return blocked
    ? S.vehicleRoomBlocked(target.seq, S.cannotTake[blocked])
    : S.vehicleRoom(
        target.seq,
        formatFixed(Math.max(0, room.payloadLeftKg), 0),
        formatPercent(capacity > 0 ? room.volumeLeftMm3 / capacity : 0, 0),
      );
}

/**
 * Kiện đang chọn (đặt dưới khung 3D, không chọn kiện nào thì không hiện gì): bàn nhích bên trái, bàn xoay và các nút bên phải;
 * nhích, xoay, đưa ra khay, chuyển sang xe khác (nút split: nút chính là xe đầu tiên còn nhận được, "▾" liệt
 * kê từng xe kèm tải trọng / chỗ trống còn lại và khoá xe không nhận được), chọn thêm kiện cùng loại / cùng bộ.
 */
export function SelectionPanel(props: SelectionPanelProps) {
  const { vehicle, selected } = props;
  const first = vehicle.boxes.find((box) => box.ref === selected[0]);
  if (!first) {
    return null;
  }
  const peers = peerRefs(vehicle, first.ref).length;
  const kit = kitRefs(vehicle, first.ref).length;
  const chosen = vehicle.boxes.filter((box) => selected.includes(box.ref));
  const targets = props.otherVehicles.map((target) => ({
    target,
    blocked: cannotTake(target, chosen),
  }));
  const main = targets.find((t) => !t.blocked) ?? targets[0];
  return (
    <section aria-label={S.title} className="border-border-default space-y-3 rounded border p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-ink-primary truncate text-[0.8125rem] font-medium">
            {selected.length > 1 ? S.count(selected.length) : `${first.partName} · ${first.label}`}
          </p>
          {selected.length === 1 && (
            <p className="text-ink-tertiary text-xs tabular-nums">
              {S.position(Math.round(first.xMm), Math.round(first.yMm), Math.round(first.zMm))}
            </p>
          )}
        </div>
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          aria-label={S.deselect}
          onClick={props.onDeselect}
        >
          <X aria-hidden />
        </Button>
      </div>
      {(peers > selected.length || kit > selected.length) && (
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {peers > selected.length && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className="px-0"
              onClick={props.onSelectPeers}
            >
              {S.selectPeers(peers)}
            </Button>
          )}
          {kit > selected.length && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className="px-0"
              onClick={props.onSelectKit}
            >
              {S.selectKit(kit)}
            </Button>
          )}
        </div>
      )}
      {props.ruleLabels.length > 0 && (
        <ul className="text-danger space-y-0.5 text-xs">
          {props.ruleLabels.map((label) => (
            <li key={label}>{label}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <NudgePad onNudge={props.onNudge} step={props.step} onStep={props.onStep} />
        </div>
        <div className="ml-auto shrink-0 space-y-2">
          <RotateGrid vehicle={vehicle} selected={selected} onRotate={props.onRotate} />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={props.onToTray}>
              <PackageOpen aria-hidden />
              {selected.length > 1 ? S.toTrayN(selected.length) : S.toTray}
            </Button>
            {main && (
              <SplitActions
                menuLabel={S.toVehicleMenu}
                hasMenu={targets.length > 1}
                primary={
                  <ActionTrigger
                    icon={ArrowRightLeft}
                    label={S.toVehicle(main.target.seq)}
                    disabled={!!main.blocked}
                    title={main.blocked ? roomText(main.target, main.blocked) : S.toVehicleHint}
                    onClick={() => props.onMoveToVehicle(main.target.seq)}
                  />
                }
              >
                {targets.map(({ target, blocked }) => (
                  <ActionTrigger
                    key={target.seq}
                    icon={ArrowRightLeft}
                    label={roomText(target, blocked)}
                    disabled={!!blocked}
                    title={S.toVehicleHint}
                    onClick={() => props.onMoveToVehicle(target.seq)}
                  />
                ))}
              </SplitActions>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
