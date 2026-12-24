"use client";

import { useState } from "react";

import { ADMIN_ROUTES, LOAD_STATUS, SHIPMENT_PERMISSIONS, UI_LABELS } from "@/constants";
import { useCan } from "@/lib/auth";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { shippingErrorMessage } from "@/features/shipping/errors";
import { usePrintDocumentPack } from "@/features/shipping/handover-docs-mutations";
import { allowedLoadActions } from "@/features/shipping/lifecycle";
import { loadNextStep } from "@/features/shipping/load-next-step";
import { useLoad } from "@/features/shipping/queries";
import { BackToOrderList } from "@/components/backoffice/BackToOrder";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { StatusDot } from "@/components/shared/StatusDot";

import { FtlLoadCards } from "./ftl/FtlLoadCards";
import { HandoverDone } from "./handover/HandoverDone";
import { LoadActions } from "./load/LoadActions";
import { LoadDialogs } from "./load/LoadDialogs";
import { LoadInfoCard } from "./load/LoadInfoCard";
import { LoadScanPreview } from "./load/LoadScanPreview";
import { LoadShipments } from "./load/LoadShipments";
import { RefetchErrorNotice } from "./primitives";
import { ShippingLoadError } from "./ShippingLoadError";
import { ShippingPermissionGate } from "./ShippingPermissionGate";
import { useShippingActor } from "./useShippingActor";

import type { PdfMode } from "@/features/shipping/handover-docs-mutations";
import type { HandoverRefusal } from "@/features/shipping/errors";
import type { Load } from "@/features/shipping/types";
import type { LoadLayoutSlot } from "./ftl/PlanVehicleCard";
import type { LoadDialogKind } from "./load/LoadDialogs";

const L = UI_LABELS.shipping;
const N = L.pack.nextStep;

function LoadBody({ id, layoutSlot }: { id: string; layoutSlot?: LoadLayoutSlot }) {
  const canRead = useCan(SHIPMENT_PERMISSIONS.read);
  const actor = useShippingActor();
  const query = useLoad(id, { enabled: canRead });
  const [dialog, setDialog] = useState<LoadDialogKind>(null);
  const [refusal, setRefusal] = useState<HandoverRefusal | null>(null);
  const [done, setDone] = useState<Load | null>(null);
  const [packError, setPackError] = useState<string | null>(null);
  const printPack = usePrintDocumentPack({
    onError: (failure) => setPackError(shippingErrorMessage(failure)),
  });
  useBreadcrumbLabel(id, query.data?.code);

  if (!canRead)
    return <ShippingLoadError error={null} kind="no-read" backHref={ADMIN_ROUTES.loads.list} />;
  if (query.isPending) {
    // Mất mạng khi chưa có dữ liệu → báo mạng, không skeleton mãi
    if (query.fetchStatus === "paused") {
      return (
        <ShippingLoadError
          error={null}
          kind="network"
          backHref={ADMIN_ROUTES.loads.list}
          onRetry={() => void query.refetch()}
        />
      );
    }
    return <PageSkeleton variant="detail" />;
  }
  const load = query.data;
  if (!load) {
    return (
      <ShippingLoadError
        error={query.error}
        backHref={ADMIN_ROUTES.loads.list}
        onRetry={() => void query.refetch()}
      />
    );
  }
  const actions = allowedLoadActions(load, actor);
  const step = loadNextStep(load, actions);
  // Người xem không làm được bước kế tiếp, hoặc đang nhập thay tài xế → nói đang chờ ai làm gì, cạnh trạng thái
  const waiting = step && (!step.action || step.actor === "driver") ? step : null;
  // Đã bàn giao → về từng đơn trên chuyến để làm bước kế tiếp, không tự chuyển trang (WEB-BACK-0303)
  const left = load.status === LOAD_STATUS.DISPATCHED || load.status === LOAD_STATUS.COMPLETED;
  const close = () => setDialog(null);
  const print = (mode: PdfMode = "open") => {
    setPackError(null);
    printPack.mutate({
      loadId: load.loadId,
      loadCode: load.code,
      fallbackName: L.pack.packFileName(load.code),
      mode,
    });
  };

  return (
    // Cùng kiểu đầu trang với báo giá (backoffice-erp-ui mục 10–11): mã chuyến lớn, trạng thái ngay dưới, một nút chính
    // là việc kế tiếp; khung hồ sơ có vòng đời.
    <div className="surface-soft surface-compact">
      {query.isError && <RefetchErrorNotice onRetry={() => void query.refetch()} />}
      <ObjectHeader
        name={load.code}
        status={<StatusDot domain="shipment" status={load.status} size="sm" />}
        meta={waiting && <span>{`${N.actors[waiting.actor]}: ${waiting.text}`}</span>}
        actions={
          <div className="flex flex-wrap items-start gap-2 lg:justify-end">
            {left && <BackToOrderList orders={load.shipments} className="contents" quiet />}
            <LoadActions
              load={load}
              actions={actions}
              step={step?.action ?? null}
              onHandover={() => setDialog("handover")}
              onPrintPack={() => print("open")}
              onDownloadPack={() => print("download")}
              printing={printPack.isPending}
              onOpen={setDialog}
            />
          </div>
        }
      />
      {packError && (
        <p role="alert" className="text-danger mb-5 text-[0.8125rem]">
          {packError}
        </p>
      )}
      <LoadInfoCard load={load} />
      <div className="space-y-5">
        <FtlLoadCards load={load} actions={actions} onOpen={setDialog} layoutSlot={layoutSlot} />
        {load.status !== LOAD_STATUS.CANCELLED && <LoadScanPreview load={load} />}
        <LoadShipments
          load={load}
          actions={actions}
          refusal={refusal}
          onDismissRefusal={() => setRefusal(null)}
        />
      </div>
      <LoadDialogs
        load={load}
        dialog={dialog}
        onClose={close}
        onRefused={setRefusal}
        onDone={(result) => {
          setRefusal(null);
          setDone(result);
          close();
        }}
      />
      {done && <HandoverDone load={done} onClose={() => setDone(null)} />}
    </div>
  );
}

/**
 * Chuyến xe (một xe của kế hoạch): vòng đời, việc tiếp theo ở nút chính, phân xe & tài xế (XR-2), in bộ chứng từ bàn giao rồi tick xác
 * nhận bàn giao (docs 09 §4.2; SPEC 04/12/2026 — không quét, không "Bắt đầu xếp xe"). `layoutSlot`: ảnh nhỏ sơ đồ xếp
 * xe do lớp ghép `components/backoffice` đưa vào (feature không import chéo).
 */
export function LoadScreen({ id, layoutSlot }: { id: string; layoutSlot?: LoadLayoutSlot }) {
  return (
    <ShippingPermissionGate permissions={[SHIPMENT_PERMISSIONS.viewPage]}>
      <LoadBody id={id} layoutSlot={layoutSlot} />
    </ShippingPermissionGate>
  );
}
