"use client";

import Link from "next/link";
import { ArrowRight, CalendarCheck, Flag, Pencil, Printer, Truck, UserRound } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { loadNextStep } from "@/features/shipping/load-next-step";
import { Button } from "@/components/ui/button";
import { NextStepNotice } from "@/components/shared/NextStepNotice";
import { ActionTrigger } from "@/components/shared/ObjectActions";

import type { AllowedLoadAction } from "@/features/shipping/lifecycle";
import type { LoadNextStepAction, LoadStepDialog } from "@/features/shipping/load-next-step";
import type { Load } from "@/features/shipping/types";
import type { LoadDialogKind } from "./LoadDialogs";

const N = UI_LABELS.shipping.pack.nextStep;
const DIALOG_ICON = {
  book: CalendarCheck,
  driver: UserRound,
  waybill: Pencil,
  handover: Truck,
  milestone: Flag,
} as const satisfies Record<LoadStepDialog, unknown>;

/**
 * Dải "Việc tiếp theo" DUY NHẤT của chuyến (mẫu `OrderNextStepStrip`; chủ chốt 04/12/2026): ai làm bước kế tiếp + đúng MỘT
 * nút cho người làm được (đặt xe, nhập thứ còn thiếu, in bộ chứng từ, xác nhận bàn giao, ghi mốc, ghi kết quả giao); người
 * khác chỉ thấy đang chờ ai. Chuyến xong / huỷ → không vẽ gì. Nút theo `allowedLoadActions` (quyền + trạng thái); Backend phải
 * re-check mọi lệnh.
 */
export function LoadNextStepStrip({
  load,
  actions,
  onOpen,
  onPrintPack,
  printing,
}: {
  load: Load;
  actions: readonly AllowedLoadAction[];
  onOpen: (dialog: LoadDialogKind) => void;
  onPrintPack: () => void;
  printing: boolean;
}) {
  const step = loadNextStep(load, actions);
  if (!step) return null;
  return (
    <NextStepNotice
      title={N.title}
      actor={N.actors[step.actor]}
      text={step.text}
      action={
        step.action ? (
          <StepAction
            action={step.action}
            onOpen={onOpen}
            onPrintPack={onPrintPack}
            printing={printing}
          />
        ) : undefined
      }
    />
  );
}

function StepAction({
  action,
  onOpen,
  onPrintPack,
  printing,
}: {
  action: LoadNextStepAction;
  onOpen: (dialog: LoadDialogKind) => void;
  onPrintPack: () => void;
  printing: boolean;
}) {
  switch (action.kind) {
    case "dialog":
      return (
        <ActionTrigger
          icon={DIALOG_ICON[action.dialog]}
          label={action.label}
          disabled={!!action.disabledReason}
          title={action.disabledReason}
          onClick={() => onOpen(action.dialog)}
        />
      );
    case "print-pack":
      return (
        <ActionTrigger
          icon={Printer}
          label={action.label}
          loading={printing}
          onClick={onPrintPack}
        />
      );
    case "link":
      return (
        <Button asChild size="sm" className="gap-1.5">
          <Link href={action.href}>
            <ArrowRight className="size-3.5" aria-hidden /> {action.label}
          </Link>
        </Button>
      );
  }
}
