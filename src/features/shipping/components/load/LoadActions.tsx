"use client";

import { Fragment } from "react";
import {
  ArrowRight,
  Boxes,
  ClipboardList,
  Download,
  FileText,
  Printer,
  Route,
  Truck,
  UserRoundCog,
} from "lucide-react";

import {
  ADMIN_ROUTES,
  LOAD_PLAN_PERMISSIONS,
  LOAD_PLAN_PRINT_LABELS,
  UI_LABELS,
} from "@/constants";
import { saveFile } from "@/lib/api/file-download";
import { useCan } from "@/lib/auth";
import { openFile } from "@/lib/files/open-blob";
import { hasLoadAction } from "@/features/shipping/lifecycle";
import { isPackCurrent } from "@/features/shipping/handover-pack";
import { loadingSheetOf } from "@/features/shipping/loading-sheet-lifecycle";
import { useDownloadLoadingSheet } from "@/features/shipping/loading-sheet-mutations";
import { ActionTrigger } from "@/components/shared/ObjectActions";
import { SplitActions } from "@/components/shared/SplitActions";

import { HandoverMissing } from "./HandoverMissing";
import { useShippingActor } from "../useShippingActor";

import type { AllowedLoadAction } from "@/features/shipping/lifecycle";
import type { LoadNextStepAction } from "@/features/shipping/load-next-step";
import type { Load } from "@/features/shipping/types";
import type { LoadDialogKind } from "./LoadDialogs";

const A = UI_LABELS.shipping.load.actions;
const P = UI_LABELS.shipping.pack;
const STEP_ICON = { assign: Truck, reassign: UserRoundCog, journey: Route } as const;

/**
 * Nút hành động của chuyến (góc phải-trên, mode-a §4.3, quy tắc split 04/12/2026): MỘT nút chính + "▾" mở các việc còn lại.
 * Nút chính là việc kế tiếp người xem làm được (`step`, xem `loadNextStep`): phân xe, in bộ chứng từ, xác nhận bàn giao, nhập
 * thay mốc, ghi kết quả giao; không có thì bộ chứng từ, rồi biên bản. Việc kia, sơ đồ xếp xe, phiếu xếp (PDF) và biên bản nằm
 * trong danh sách.
 * Gate theo `allowedLoadActions` (quyền + trạng thái) — không rải if/else trong JSX. Backend phải re-check (BR-18, BR-37).
 */
export function LoadActions({
  load,
  actions,
  step,
  onHandover,
  onPrintPack,
  onDownloadPack,
  printing,
  onOpen,
}: {
  load: Load;
  actions: readonly AllowedLoadAction[];
  /** Việc kế tiếp của chuyến mà người xem làm được. */
  step: LoadNextStepAction | null;
  onHandover: () => void;
  onPrintPack: () => void;
  /** Cùng một lần in bộ chứng từ nhưng lưu file về máy thay vì mở tab mới. */
  onDownloadPack: () => void;
  printing: boolean;
  /** Mở hộp thoại sửa thiếu sót của dòng "Thiếu …" (đổi xe / tài xế). */
  onOpen: (dialog: LoadDialogKind) => void;
}) {
  const printPack = hasLoadAction(actions, "printPack");
  // Dòng "Thiếu …" chỉ bấm được khi người xem đổi được xe / tài xế (quyền + trạng thái)
  const fixLines = hasLoadAction(actions, "reassign") ? onOpen : undefined;
  const viewPack = hasLoadAction(actions, "viewPack");
  const handover = hasLoadAction(actions, "handover");
  const sheet = loadingSheetOf(load, useShippingActor());
  const downloadSheet = useDownloadLoadingSheet();
  // Phiếu sơ đồ xếp của xe: trang in cần `fulfillment-load-plans:READ` (LoadSheetPrint) — thiếu quyền thì không hiện mục dẫn
  // vào trang 403. UI-only — Backend phải re-check.
  const canViewLayout = useCan(LOAD_PLAN_PERMISSIONS.read);
  const layoutHref =
    canViewLayout && load.loadPlanId && load.vehicleSeq != null
      ? ADMIN_ROUTES.loadPlans.print(load.loadPlanId, load.vehicleSeq)
      : null;

  const printItem = printPack && (
    <ActionTrigger
      icon={Printer}
      label={printing ? P.printingPack : P.printPack}
      disabled={!!printPack.disabledReason}
      loading={printing}
      title={printPack.disabledReason}
      onClick={onPrintPack}
    />
  );
  const downloadPackItem = printPack && (
    <ActionTrigger
      icon={Download}
      label={P.downloadPack}
      disabled={!!printPack.disabledReason}
      loading={printing}
      title={printPack.disabledReason}
      onClick={onDownloadPack}
    />
  );
  // Xe đã bàn giao: bản sao bộ chứng từ — không khoá theo thiếu sót (BE không kiểm khi in bản sao)
  const viewPackItem = viewPack && (
    <ActionTrigger
      icon={FileText}
      label={printing ? P.printingPack : P.viewPack}
      loading={printing}
      onClick={onPrintPack}
    />
  );
  const downloadCopyItem = viewPack && (
    <ActionTrigger
      icon={Download}
      label={P.downloadPackCopy}
      loading={printing}
      onClick={onDownloadPack}
    />
  );
  const handoverItem = handover && (
    <ActionTrigger
      icon={Truck}
      label={A.handover}
      disabled={!!handover.disabledReason}
      title={handover.disabledReason}
      onClick={onHandover}
    />
  );
  const manifestItem = (
    <ActionTrigger
      icon={ClipboardList}
      label={A.manifest}
      href={ADMIN_ROUTES.loads.manifest(load.loadId)}
    />
  );
  // Việc kế tiếp không phải in / bàn giao (phân xe, đổi xe, nhập thay mốc, in lại nhãn, ghi kết quả giao)
  const stepItem =
    step?.kind === "link" ? (
      <ActionTrigger icon={ArrowRight} label={step.label} href={step.href} />
    ) : step?.kind === "dialog" && step.dialog !== "handover" ? (
      <ActionTrigger
        icon={STEP_ICON[step.dialog]}
        label={step.label}
        disabled={!!step.disabledReason}
        title={step.disabledReason}
        onClick={() => onOpen(step.dialog)}
      />
    ) : null;
  // Đã phân xe: bộ đã in còn khớp → nút chính là xác nhận; còn lại → in bộ chứng từ. Chuyến khác: biên bản.
  const handoverFirst = !!handoverItem && isPackCurrent(load);
  const primary =
    stepItem ?? (handoverFirst ? handoverItem : printItem || viewPackItem || manifestItem);
  const manifestInMenu = primary !== manifestItem;
  const inMenu = [handoverItem, printItem, viewPackItem].filter((item) => item && item !== primary);
  const hasMenu =
    inMenu.length > 0 ||
    !!downloadPackItem ||
    !!downloadCopyItem ||
    !!layoutHref ||
    !!sheet ||
    manifestInMenu;

  return (
    <div className="flex flex-col items-end gap-1.5">
      <SplitActions primary={primary} menuLabel={P.moreActions} hasMenu={hasMenu}>
        {inMenu.map((item, index) => (
          <Fragment key={index}>{item}</Fragment>
        ))}
        {downloadPackItem}
        {downloadCopyItem}
        {layoutHref && <ActionTrigger icon={Boxes} label={A.viewLayout} href={layoutHref} newTab />}
        {sheet && (
          <>
            <ActionTrigger
              icon={FileText}
              label={LOAD_PLAN_PRINT_LABELS.pdfView}
              loading={downloadSheet.isPending}
              onClick={() => downloadSheet.mutate(sheet, { onSuccess: openFile })}
            />
            <ActionTrigger
              icon={Download}
              label={LOAD_PLAN_PRINT_LABELS.pdfButton}
              loading={downloadSheet.isPending}
              onClick={() => downloadSheet.mutate(sheet, { onSuccess: saveFile })}
            />
          </>
        )}
        {manifestInMenu && manifestItem}
      </SplitActions>
      {/* R7: vì sao nút khoá, nói ngay dưới nút chứ không chỉ ở `title` (S18-1, FE#291 U45 / U82) */}
      {(printPack || handover) && (
        <HandoverMissing load={load} onOpen={fixLines} printIsPrimary={primary === printItem} />
      )}
    </div>
  );
}
