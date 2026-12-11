"use client";

import { ArrowRightLeft, History, Pencil, Power } from "lucide-react";

import { DRIVER_STATUS, UI_LABELS } from "@/constants";

import { driverDisplayName } from "@/features/driver/selectors";

import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { StatusTag } from "@/components/shared/StatusTag";

import type { Driver } from "@/features/driver/types";
import type { DriverColumnHandlers } from "./columns";

const L = UI_LABELS.driver;

const STATUS_ACTION_LABEL: Record<Driver["status"], string> = {
  ACTIVE: L.toActive,
  INACTIVE: L.toInactive,
};

/** Menu "⋯": Sửa, Chuyển kho, Nhật ký, đổi trạng thái (Ngưng chữ đỏ, cuối) — theo `driverActions`. */
export function DriverRowActions({ row, h }: { row: Driver; h: DriverColumnHandlers }) {
  const actions = h.actionsOf(row);
  return (
    <RowActionsMenu
      label={`Thao tác — ${driverDisplayName(row)}`}
      actions={[
        ...(actions.edit ? [{ label: L.edit, icon: Pencil, onSelect: () => h.onEdit(row) }] : []),
        ...(actions.transfer
          ? [{ label: L.transfer, icon: ArrowRightLeft, onSelect: () => h.onTransfer(row) }]
          : []),
        { label: L.history, icon: History, onSelect: () => h.onHistory(row) },
        ...actions.statusTargets.map((target) => ({
          label: STATUS_ACTION_LABEL[target],
          icon: Power,
          danger: target === DRIVER_STATUS.INACTIVE,
          onSelect: () => h.onStatus(row, target),
        })),
      ]}
    />
  );
}

/** Ô có cờ cảnh báo đi kèm (nhãn ngắn + giải thích khi rê chuột). */
export function DriverFlag({ show, label, hint }: { show: boolean; label: string; hint: string }) {
  if (!show) return null;
  return (
    <span title={hint}>
      <StatusTag tone="warning">{label}</StatusTag>
    </span>
  );
}
