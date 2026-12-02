"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";

import {
  cartonCheckHoldReasonLabel,
  FULFILLMENT_PICK_PERMISSIONS,
  PACK_STATUS,
  UI_LABELS,
  WORKSPACE_PATHS,
} from "@/constants";
import { useWorkspaceHref } from "@/lib/workspace";
import { Button } from "@/components/ui/button";

import { CARTON_CHECK_BUTTON as BUTTON } from "./StartCheckButton";
import { CompleteDialog } from "./CompleteDialog";
import { StartCheckButton } from "./StartCheckButton";

import type { CartonCheckAccess } from "@/features/fulfillment/carton-check-lifecycle";
import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";
import type { FulfillmentActor } from "@/features/fulfillment/lifecycle";

const N = UI_LABELS.cartonCheck.notice;

function noActionText(session: CartonCheckSession, access: CartonCheckAccess): string | null {
  if (session.status === PACK_STATUS.COMPLETED) return N.readOnlyDone;
  if (session.status === PACK_STATUS.CANCELLED) return N.cancelled;
  if (!access.canPack) return N.viewOnly;
  return null;
}

/**
 * Cột phải: các thao tác cấp phiên — bắt đầu, hoàn tất (trạng thái, người bắt đầu, đơn đã khoá nằm ở khung hồ sơ
 * `CartonCheckProfile`). Bắt đầu chỉ
 * gọi `packing-start`; người khác bắt đầu trước thì BE `PACKING_TAKEN` (quản lý kho thì không), câu báo nêu tên người đó.
 */
export function CartonCheckStatusCard({
  session,
  access,
  actor,
  waitingPick,
  onStarted,
}: {
  session: CartonCheckSession;
  access: CartonCheckAccess;
  actor: FulfillmentActor;
  /** Lấy hàng chưa xong (theo task) → chưa bắt đầu kiểm được, ẩn nút Bắt đầu. */
  waitingPick: boolean;
  /** Phiên vừa bắt đầu (xem `StartCheckButton`). */
  onStarted?: () => void;
}) {
  const href = useWorkspaceHref();
  const [dialog, setDialog] = useState<"complete" | null>(null);
  const idle = waitingPick ? N.waitingPick : noActionText(session, access);

  return (
    <section className="border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-(--card-shadow)">
      <div className="space-y-2">
        {access.canStart && !waitingPick && (
          <StartCheckButton session={session} onStarted={onStarted} />
        )}
        {access.canWork && (
          <Button
            type="button"
            size="sm"
            disabled={access.held}
            onClick={() => setDialog("complete")}
            className={BUTTON}
          >
            <CheckCircle2 className="size-3.5" /> {UI_LABELS.cartonCheck.action.complete}
          </Button>
        )}
        {access.canWork && session.holdReason && (
          <p className="text-ink-tertiary text-center text-xs">
            {UI_LABELS.cartonCheck.hold.blocked(cartonCheckHoldReasonLabel(session.holdReason))}
          </p>
        )}
        {idle && (waitingPick || (!access.canStart && !access.canWork)) && (
          <p className="text-ink-tertiary text-center text-xs">{idle}</p>
        )}
        {actor.can(FULFILLMENT_PICK_PERMISSIONS.viewPage) && (
          <Button variant="ghost" size="sm" asChild className="text-accent w-full">
            <Link href={href(WORKSPACE_PATHS.pickingTask(session.taskId))}>
              {UI_LABELS.fulfillment.action.openPicking} <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        )}
      </div>
      {dialog === "complete" && (
        <CompleteDialog session={session} onClose={() => setDialog(null)} />
      )}
    </section>
  );
}
