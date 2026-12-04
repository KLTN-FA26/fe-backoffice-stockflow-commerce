"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, UserRoundCog } from "lucide-react";

import {
  cartonCheckHoldReasonLabel,
  FULFILLMENT_PICK_PERMISSIONS,
  PACK_STATUS,
  UI_LABELS,
  WORKSPACE_PATHS,
} from "@/constants";
import { useWorkspaceHref } from "@/lib/workspace";
import { completionReadiness } from "@/features/fulfillment/carton-check-selectors";
import { Button } from "@/components/ui/button";

import { assigneeLabel } from "../primitives";
import { CARTON_CHECK_BUTTON as BUTTON } from "./StartCheckButton";
import { CompleteDialog } from "./CompleteDialog";
import { HandOverDialog } from "./HandOverDialog";
import { PrintSetActions } from "./PrintSetActions";
import { StartCheckButton } from "./StartCheckButton";

import type { CartonCheckAccess } from "@/features/fulfillment/carton-check-lifecycle";
import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";
import type { FulfillmentActor } from "@/features/fulfillment/lifecycle";
import type { FulfillmentTask } from "@/features/fulfillment/types";
import type { LabelPrint } from "./useLabelPrint";

const N = UI_LABELS.cartonCheck.notice;
const C = UI_LABELS.cartonCheck.complete;

function noActionText(session: CartonCheckSession, access: CartonCheckAccess): string | null {
  if (session.status === PACK_STATUS.COMPLETED) return N.readOnlyDone;
  if (session.status === PACK_STATUS.CANCELLED) return N.cancelled;
  if (!access.canPack) return N.viewOnly;
  return null;
}

/**
 * Lý do ngắn "Đã kiểm thùng" đang tắt (SPEC 04/12 §6.1), theo thứ tự BE `CartonCheck.complete`: đơn treo → chưa in bộ mẫu
 * in → còn thùng cần in lại nhãn → còn thùng chưa có nhãn; `null` = bấm được. UI-only — Backend phải re-check (BR-06,
 * `PACK_ORDER_ON_HOLD` / `PACK_PRINT_SET_NOT_PRINTED` / `LABEL_REPRINT_NEEDED` / `LABEL_NOT_PRINTED`).
 */
function completeBlockedReason(
  session: CartonCheckSession,
  access: CartonCheckAccess,
): string | null {
  if (access.held && session.holdReason) {
    return UI_LABELS.cartonCheck.hold.blocked(cartonCheckHoldReasonLabel(session.holdReason));
  }
  const ready = completionReadiness(session);
  if (!ready.printed) return C.blockedNotPrinted;
  if (ready.needsReprint.length > 0) return C.blockedReprint(ready.needsReprint.length);
  if (ready.unlabeled.length > 0) return C.blockedNoLabel(ready.unlabeled.length);
  return null;
}

/**
 * Cột phải: các thao tác cấp phiên — bắt đầu, in bộ mẫu in, "Đã kiểm thùng" (trạng thái, người bắt đầu, đơn đã khoá nằm ở
 * khung hồ sơ `CartonCheckProfile`). Bắt đầu chỉ gọi `packing-start` (rồi phát nhãn); người khác bắt đầu trước thì BE
 * `PACKING_TAKEN` (quản lý kho thì không), câu báo nêu tên người đó.
 */
export function CartonCheckStatusCard({
  session,
  access,
  actor,
  waitingPick,
  task,
  labelPrint,
  onStarted,
}: {
  session: CartonCheckSession;
  access: CartonCheckAccess;
  actor: FulfillmentActor;
  /** Lấy hàng chưa xong (theo task) → chưa bắt đầu kiểm được, ẩn nút Bắt đầu. */
  waitingPick: boolean;
  /** Task đọc được (cần fulfillment-pick-lists:READ) — biết người được gán lấy hàng để hỏi lại khi người khác bắt đầu. */
  task?: FulfillmentTask;
  /** Phát / in nhãn của màn trạm (dùng chung với bảng thùng). */
  labelPrint: LabelPrint;
  /** Phiên vừa bắt đầu (xem `StartCheckButton`). */
  onStarted?: () => void;
}) {
  const href = useWorkspaceHref();
  const [dialog, setDialog] = useState<"complete" | "handover" | null>(null);
  const idle = waitingPick ? N.waitingPick : noActionText(session, access);
  const blockedReason = access.canWork ? completeBlockedReason(session, access) : null;

  return (
    <section className="border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-(--card-shadow)">
      <div className="space-y-2">
        {access.canStart && !waitingPick && (
          <StartCheckButton
            session={session}
            otherAssignee={
              task?.assignedUserId && task.assignedUserId !== actor.userId
                ? { label: assigneeLabel(task.assignedUserId, task.assignedUserName, actor.userId) }
                : null
            }
            onStarted={onStarted}
          />
        )}
        <PrintSetActions session={session} access={access} labelPrint={labelPrint} />
        {access.canWork && (
          <Button
            type="button"
            size="sm"
            disabled={blockedReason !== null}
            onClick={() => setDialog("complete")}
            className={BUTTON}
          >
            <CheckCircle2 className="size-3.5" /> {UI_LABELS.cartonCheck.action.complete}
          </Button>
        )}
        {blockedReason && <p className="text-ink-tertiary text-center text-xs">{blockedReason}</p>}
        {access.canHandOver && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDialog("handover")}
            className={BUTTON}
          >
            <UserRoundCog className="size-3.5" /> {UI_LABELS.cartonCheck.handOver.action}
          </Button>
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
      {dialog === "handover" && (
        <HandOverDialog session={session} onClose={() => setDialog(null)} />
      )}
    </section>
  );
}
