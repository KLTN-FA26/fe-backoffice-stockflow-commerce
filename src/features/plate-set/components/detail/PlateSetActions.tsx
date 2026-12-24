"use client";

import { useState } from "react";
import { ArrowRightLeft, Ban, CalendarPlus, Layers, Pencil, RotateCcw } from "lucide-react";

import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";

import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";

import { CostDialog } from "../dialogs/CostDialog";
import { ExtendDialog } from "../dialogs/ExtendDialog";
import { FullSetDialog } from "../dialogs/FullSetDialog";
import { RemakeDialog } from "../dialogs/RemakeDialog";
import { RetireDialog } from "../dialogs/RetireDialog";
import { TransferDialog } from "../dialogs/TransferDialog";

import type { LucideIcon } from "lucide-react";
import type { PlateSet, PlateSetAction } from "../../types";

const A = PLATE_SET_LABELS.action;
const ICONS: Record<PlateSetAction, LucideIcon> = {
  extend: CalendarPlus,
  remake: RotateCcw,
  fullSet: Layers,
  transfer: ArrowRightLeft,
  cost: Pencil,
  retire: Ban,
};

/**
 * Thao tác của bộ theo `plateSetActionsOf`: việc đầu là nút chính, còn lại trong "▾"; Ngừng dùng chữ đỏ ở cuối, không bao
 * giờ là nút chính.
 */
export function PlateSetActions({
  set,
  actions,
}: {
  set: PlateSet;
  actions: readonly PlateSetAction[];
}) {
  const [open, setOpen] = useState<PlateSetAction | null>(null);
  const close = () => setOpen(null);
  const primary = actions.find((action) => action !== "retire");
  const rest = actions.filter((action) => action !== primary);
  const trigger = (action: PlateSetAction) => (
    <ActionTrigger
      key={action}
      icon={ICONS[action]}
      label={A[action]}
      danger={action === "retire"}
      onClick={() => setOpen(action)}
    />
  );
  if (actions.length === 0) return null;

  return (
    <>
      <ObjectActions
        split
        primary={primary && trigger(primary)}
        hasMenu={rest.length > 0}
        menuLabel={PLATE_SET_LABELS.detail.actionsMenu}
      >
        {rest.map(trigger)}
      </ObjectActions>
      {open === "extend" && <ExtendDialog set={set} onClose={close} />}
      {open === "remake" && <RemakeDialog set={set} onClose={close} />}
      {open === "fullSet" && <FullSetDialog set={set} onClose={close} />}
      {open === "transfer" && <TransferDialog set={set} onClose={close} />}
      {open === "cost" && <CostDialog set={set} onClose={close} />}
      {open === "retire" && <RetireDialog set={set} onClose={close} />}
    </>
  );
}
