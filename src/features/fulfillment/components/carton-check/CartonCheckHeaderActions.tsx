"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  History,
  Package,
  Plus,
  Printer,
  RefreshCw,
  UserRoundCog,
} from "lucide-react";

import {
  ADMIN_ROUTES,
  cartonCheckHoldReasonLabel,
  FULFILLMENT_PICK_PERMISSIONS,
  LOAD_PLAN_PERMISSIONS,
  PACK_STATUS,
  SHIPMENT_PERMISSIONS,
  UI_LABELS,
  WORKSPACE_PATHS,
} from "@/constants";
import { useCan } from "@/lib/auth";
import { formatClock, formatDateTime } from "@/lib/format/date";
import { useWorkspaceHref } from "@/lib/workspace";
import {
  printableCartons,
  printSetStep,
  stationActions,
} from "@/features/fulfillment/carton-check-lifecycle";
import { completionReadiness } from "@/features/fulfillment/carton-check-selectors";
import { useCanOpenOrder } from "@/components/backoffice/BackToOrder";
import { ActionTrigger } from "@/components/shared/ObjectActions";
import { SplitActions } from "@/components/shared/SplitActions";
import { Button } from "@/components/ui/button";

import { assigneeLabel } from "../primitives";
import { CompleteDialog } from "./CompleteDialog";
import { HandOverDialog } from "./HandOverDialog";
import { PackingSheetAction } from "./PackingSheetAction";
import { PrintHistoryDialog } from "./PrintHistoryDialog";
import { StartCheckButton } from "./StartCheckButton";
import { usePrintSetTab } from "./usePrintSetTab";

import type { ReactNode } from "react";
import type {
  CartonCheckAccess,
  StationAction,
} from "@/features/fulfillment/carton-check-lifecycle";
import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";
import type { FulfillmentActor } from "@/features/fulfillment/lifecycle";
import type { FulfillmentTask } from "@/features/fulfillment/types";
import type { LabelPrint } from "./useLabelPrint";

const A = UI_LABELS.cartonCheck.action;
const P = UI_LABELS.cartonCheck.printSet;
const C = UI_LABELS.cartonCheck.complete;
const N = UI_LABELS.cartonCheck.notice;
const HINT = "text-ink-tertiary text-right text-xs whitespace-nowrap";
const SIDE_BUTTON = "h-(--action-h) gap-1.5 rounded-(--action-radius)";

/**
 * Lý do ngắn "Đã kiểm thùng" đang tắt, theo thứ tự BE `CartonCheck.complete`: đơn treo → chưa tạo mẫu in → mẫu đã cũ →
 * còn thùng cần in lại nhãn → còn thùng chưa có nhãn; `null` = bấm được. UI-only — Backend phải re-check (BR-06,
 * `PACK_ORDER_ON_HOLD` / `PACK_PRINT_SET_NOT_PRINTED` / `PACK_PRINT_SET_STALE` / `LABEL_REPRINT_NEEDED` / `LABEL_NOT_PRINTED`).
 */
function completeBlockedReason(
  session: CartonCheckSession,
  access: CartonCheckAccess,
): string | null {
  if (access.held && session.holdReason) {
    return UI_LABELS.cartonCheck.hold.blocked(cartonCheckHoldReasonLabel(session.holdReason));
  }
  const ready = completionReadiness(session);
  if (!ready.printed) return P.completeAfterCreate;
  if (ready.stale) return P.completeAfterRecreate;
  if (ready.needsReprint.length > 0) return C.blockedReprint(ready.needsReprint.length);
  if (ready.unlabeled.length > 0) return C.blockedNoLabel(ready.unlabeled.length);
  return null;
}

/** Câu khi không còn nút nào cho người này (chờ lấy hàng, chỉ xem, phiên huỷ). */
function idleText(
  session: CartonCheckSession,
  access: CartonCheckAccess,
  waitingPick: boolean,
): string | null {
  if (waitingPick) return N.waitingPick;
  if (session.status === PACK_STATUS.CANCELLED) return N.cancelled;
  if (!access.canPack && session.status !== PACK_STATUS.COMPLETED) return N.viewOnly;
  return null;
}

/** "Tạo lúc … · người tạo · đã in n lần" — n là số lần in từ lúc tạo mẫu hiện tại (gồm cả lần tạo). */
function createdLine(session: CartonCheckSession): string | null {
  const created = session.printSetCreated;
  if (!created) return null;
  const history = session.printSetHistory;
  const from = history.findIndex((print) => print.printedAt === created.printedAt);
  const count = from < 0 ? 1 : history.length - from;
  return P.createdLine(formatDateTime(created.printedAt), created.printedByName, count);
}

/**
 * Nút của trạm kiểm thùng ở góc phải trên, cùng hàng với số đơn — cùng chỗ, cùng kiểu với "Biên bản bàn giao" của trang
 * chuyến (anh chốt 05/12/2026; quy tắc nút chia 04/12/2026: một nút chính + ▾ dính liền). Nút chia chỉ chứa việc PDF: Tạo
 * nhãn thùng → In / Xem / Tải nhãn thùng (bao nhiêu lần cũng được, cả sau bàn giao), In toàn bộ, Lịch sử in. "← Về đơn" và
 * "→ Lập kế hoạch xếp xe" (sau "Đã kiểm thùng") là nút riêng. Đã cũ (thùng thêm / bị loại / nhãn in lại) → "Tạo lại mã vận
 * đơn" và "Đã kiểm thùng" chờ tới khi tạo lại. Nút theo `stationActions` (quyền + trạng thái) — không rải if/else trong JSX.
 * UI-only — Backend phải re-check.
 */
export function CartonCheckHeaderActions({
  session,
  access,
  actor,
  task,
  waitingPick,
  labelPrint,
  onStarted,
}: {
  session: CartonCheckSession;
  access: CartonCheckAccess;
  actor: FulfillmentActor;
  task?: FulfillmentTask;
  waitingPick: boolean;
  labelPrint: LabelPrint;
  onStarted?: () => void;
}) {
  const href = useWorkspaceHref();
  const canPlanLoad = useCan(LOAD_PLAN_PERMISSIONS.create);
  const canOpenShipment = useCan(SHIPMENT_PERMISSIONS.read);
  const canOpenOrder = useCanOpenOrder();
  const [pdfError, setPdfError] = useState<string | null>(null);
  const printSet = usePrintSetTab(session.taskId, setPdfError);
  const [dialog, setDialog] = useState<"complete" | "handover" | "history" | null>(null);

  const model = stationActions(session, access, {
    waitingPick,
    canPlanLoad,
    canOpenOrder,
    canOpenShipment,
    canOpenPicking: actor.can(FULFILLMENT_PICK_PERMISSIONS.viewPage),
  });
  const step = printSetStep(session);
  const holdText =
    access.held && session.holdReason
      ? UI_LABELS.cartonCheck.hold.printBlocked(cartonCheckHoldReasonLabel(session.holdReason))
      : undefined;
  const blockedReason = access.canWork ? completeBlockedReason(session, access) : null;
  const shipment = model.readyShipment;
  // Bàn giao hết: in / xem / tải tắt, di chuột thấy "Đơn đã giao cho khách" (BE chỉ in tới khi bàn giao)
  const gone = model.handedOver;
  const goneTitle = gone ? A.handedOverTooltip : undefined;
  const printTrigger = (icon: typeof Printer, label: string, disabled = false, title?: string) => (
    <ActionTrigger
      icon={icon}
      label={label}
      disabled={disabled || access.held || gone}
      loading={printSet.isPending}
      title={goneTitle ?? title ?? holdText}
      onClick={printSet.print}
    />
  );

  const render = (action: StationAction): ReactNode => {
    switch (action) {
      case "start":
        return (
          <StartCheckButton
            session={session}
            className={SIDE_BUTTON}
            otherAssignee={
              task?.assignedUserId && task.assignedUserId !== actor.userId
                ? { label: assigneeLabel(task.assignedUserId, task.assignedUserName, actor.userId) }
                : null
            }
            onStarted={onStarted}
          />
        );
      case "createSet":
        return printTrigger(Plus, A.createSet);
      case "printSet":
        return printTrigger(Printer, A.printSet);
      case "recreateSet":
        return model.recreateDisabled
          ? printTrigger(RefreshCw, A.recreateSet, true, A.recreateSetIdle)
          : printTrigger(RefreshCw, A.recreateSet);
      case "viewSet":
        return printTrigger(Eye, A.viewSet);
      case "printLabels":
        return (
          <ActionTrigger
            icon={Printer}
            label={gone ? A.printAll : `${A.printAll} (${printableCartons(session).length})`}
            loading={labelPrint.printing}
            disabled={gone}
            title={goneTitle}
            onClick={() => labelPrint.openPrint({ lpns: undefined })}
          />
        );
      case "printSheet":
        return (
          <PackingSheetAction
            taskId={session.taskId}
            label={A.printSheet}
            onError={setPdfError}
            disabled={gone}
            title={goneTitle}
          />
        );
      case "printHistory":
        return (
          <ActionTrigger
            icon={History}
            label={A.printHistory(session.printSetHistory.length)}
            onClick={() => setDialog("history")}
          />
        );
      case "downloadSet":
        return (
          <ActionTrigger
            icon={Download}
            label={A.downloadSet}
            disabled={access.held || gone}
            title={goneTitle}
            loading={printSet.isPending}
            onClick={printSet.download}
          />
        );
      case "downloadSheet":
        return (
          <PackingSheetAction
            taskId={session.taskId}
            label={A.downloadSheet}
            onError={setPdfError}
            download
            disabled={gone}
            title={goneTitle}
          />
        );
      case "openShipment":
        return shipment ? (
          <ActionTrigger
            icon={Package}
            label={A.openShipment(shipment.code)}
            href={ADMIN_ROUTES.shipments.detail(shipment.shipmentId)}
          />
        ) : null;
      case "handOver":
        return (
          <ActionTrigger
            icon={UserRoundCog}
            label={UI_LABELS.cartonCheck.handOver.action}
            onClick={() => setDialog("handover")}
          />
        );
      case "openPicking":
        return (
          <ActionTrigger
            icon={ArrowRight}
            label={UI_LABELS.fulfillment.action.openPicking}
            href={href(WORKSPACE_PATHS.pickingTask(session.taskId))}
          />
        );
    }
  };

  const idle = idleText(session, access, waitingPick);
  const created = step === "print" || step === "done" ? createdLine(session) : null;
  const done = session.status === PACK_STATUS.COMPLETED && session.completedAt;
  const hasButtons = model.primary !== null || model.menu.length > 0;

  return (
    <div className="flex flex-col items-end gap-1.5 print:hidden">
      {created && <p className={HINT}>{created}</p>}
      {blockedReason && <p className={HINT}>{blockedReason}</p>}
      {holdText && access.canPrintSet && !blockedReason && <p className={HINT}>{holdText}</p>}
      {pdfError && (
        <p role="alert" className="text-danger max-w-[22rem] text-right text-xs">
          {pdfError}
        </p>
      )}
      {labelPrint.error && (
        <p role="alert" className="text-danger max-w-[22rem] text-right text-xs">
          {labelPrint.error}
        </p>
      )}
      {idle && <p className={HINT}>{idle}</p>}
      {/* Dòng chữ (tạo lúc, lý do khoá…) nằm trên, hàng nút nằm dưới */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {done && (
          <span className="text-positive-ink bg-positive/10 inline-flex h-(--action-h) items-center gap-1.5 rounded-(--action-radius) px-2.5 text-[0.8125rem] font-medium">
            <CheckCircle2 className="size-3.5" aria-hidden /> {A.doneChip(formatClock(done))}
          </span>
        )}
        {/* "← Về đơn" là nút thường riêng; nút chia chỉ chứa việc in / xem / tải PDF (anh chốt 05/12/2026) */}
        {model.backToOrder && (
          <Button variant="outline" size="sm" asChild className={SIDE_BUTTON}>
            <Link href={ADMIN_ROUTES.orders.detail(session.orderId)}>
              <ArrowLeft className="size-3.5" aria-hidden />
              {A.backToOrder(session.orderNumber ?? "")}
            </Link>
          </Button>
        )}
        {/* Việc kế tiếp sau "Đã kiểm thùng": lập kế hoạch xếp xe cho lô giao vừa tạo (cùng đường dẫn với hộp kết quả) */}
        {model.planLoad && shipment && session.warehouseId && (
          <Button size="sm" asChild className={SIDE_BUTTON}>
            <Link href={ADMIN_ROUTES.loadPlans.createFor(session.warehouseId, shipment.shipmentId)}>
              <ArrowRight className="size-3.5" aria-hidden />
              {A.planLoad}
            </Link>
          </Button>
        )}
        {hasButtons && (
          <SplitActions
            primary={model.primary ? render(model.primary) : undefined}
            menuLabel={A.printMore}
            hasMenu={model.menu.length > 0}
          >
            {model.menu.map((action) => (
              <Fragment key={action}>{render(action)}</Fragment>
            ))}
          </SplitActions>
        )}
        {access.canWork && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={blockedReason !== null}
            onClick={() => setDialog("complete")}
            className={SIDE_BUTTON}
          >
            <CheckCircle2 className="size-3.5" /> {A.complete}
          </Button>
        )}
      </div>
      {dialog === "complete" && (
        <CompleteDialog session={session} onClose={() => setDialog(null)} />
      )}
      {dialog === "handover" && (
        <HandOverDialog session={session} onClose={() => setDialog(null)} />
      )}
      {dialog === "history" && (
        <PrintHistoryDialog prints={session.printSetHistory} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}
