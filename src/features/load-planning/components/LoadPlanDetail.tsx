"use client";

import { useRef, useState } from "react";

import { LOAD_PLAN_PERMISSIONS, UI_LABELS } from "@/constants";
import { useCan, usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { NO_ACTIONS, loadPlanActions } from "@/features/load-planning/lifecycle";
import { isFinalLoadPlan, planWarehouseLabel } from "@/features/load-planning/plan-selectors";
import { useLoadPlan, useLoadPlanLayouts } from "@/features/load-planning/queries";
import { Alert } from "@/components/shared/Alert";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { PlacementEditorGate } from "./editor/PlacementEditorGate";

import { DetailLoadError } from "./detail/DetailLoadError";
import { PlanActions } from "./detail/PlanActions";
import { useDirectCalculate } from "./detail/useDirectCalculate";
import { PlanBody } from "./detail/PlanBody";
import { PlanDialogs } from "./detail/PlanDialogs";
import { PlanPreviewBanner } from "./detail/PlanPreviewBanner";
import { PlanHeaderCard } from "./detail/PlanHeaderCard";
import { PendingUnloadsCard } from "./detail/PendingUnloadsCard";
import { PlanNotices } from "./detail/PlanNotices";
import { usePlanPreview } from "./detail/usePlanPreview";

import type { PlanDialogKind } from "./detail/PlanActions";

function DetailBody({ id }: { id: string }) {
  const canRead = useCan(LOAD_PLAN_PERMISSIONS.read);
  const can = usePermissionChecker();
  const query = useLoadPlan(id, { enabled: canRead });
  const plan = query.data;
  const hasVehicles = (plan?.vehicles.length ?? 0) > 0;
  const layouts = useLoadPlanLayouts(id, canRead && hasVehicles);
  const [dialog, setDialog] = useState<PlanDialogKind | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Chỉnh xếp tay (PR F5): thay phần tab bằng trình soạn tới khi lưu hoặc thoát
  const [editing, setEditing] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  // Vào / ra trình soạn thì về đầu trang: trang cao hơn khung nhìn nên giữ nguyên vị trí cuộn sẽ mở ra giữa chừng (UX-12)
  const toggleEditor = (on: boolean) => {
    setEditing(on);
    top.current?.scrollIntoView?.({ block: "start" });
  };
  useBreadcrumbLabel(id, plan?.code);
  const direct = useDirectCalculate(id, setNotice);
  // Kết quả tính xếp xe chưa lưu (XEP-THU): chỉ có khi kế hoạch đã có xe; chưa có xe thì tính xong lưu ngay
  const preview = usePlanPreview(id, setNotice);

  if (!canRead) return <DetailLoadError error={null} kind="no-read" />;
  if (query.isPending) {
    // Mất mạng khi chưa có dữ liệu → báo mạng, không skeleton mãi
    if (query.fetchStatus === "paused")
      return <DetailLoadError error={null} kind="network" onRetry={() => void query.refetch()} />;
    return <PageSkeleton variant="detail" />;
  }
  if (!plan) return <DetailLoadError error={query.error} onRetry={() => void query.refetch()} />;

  const actions = loadPlanActions(plan, { can });
  // Kế hoạch rời PLANNED (người khác chốt / huỷ) hoặc mất quyền: BE từ chối mọi lần lưu, nên đóng trình soạn và báo
  if (editing && !actions.editPlacements) {
    setEditing(false);
    setNotice(UI_LABELS.loadPlan.editor.closedByStatus);
  }
  // BE trả mã + tên kho cạnh `warehouseId` (#286), đọc được cả khi không có quyền danh mục kho; BE cũ chưa trả thì "—",
  // không bao giờ hiện UUID thô.
  const warehouseLabel = planWarehouseLabel(plan) ?? UI_LABELS.loadPlan.detail.unknownWarehouse;
  const final = isFinalLoadPlan(plan.status);
  // Đang xem kết quả chưa lưu: chỉ xem (không nút ghi, không chỉnh tay, không "Đối chiếu"). Xem "Bản đang lưu" cũng vậy.
  const previewing = preview.preview !== null;
  const showPreview = preview.preview !== null && preview.view === "preview";
  const bodyPlan = preview.preview && showPreview ? preview.preview.plan : plan;
  const bodyLayouts = preview.preview && showPreview ? preview.preview.layouts : layouts.data;
  const calculate = () => (plan.vehicles.length === 0 ? direct.run() : preview.startPlan());

  return (
    <>
      <div ref={top}>
        <PlanHeaderCard
          plan={plan}
          warehouseLabel={warehouseLabel}
          compact={editing}
          actions={
            editing || previewing ? null : (
              <PlanActions
                actions={actions}
                onOpen={setDialog}
                // Chưa có bố cục thì tính xong lưu ngay (S16-5); đã có thì ra kết quả chưa lưu, không hộp thoại (XEP-THU)
                onCalculate={calculate}
                onEdit={() => toggleEditor(true)}
                calculating={direct.pending || preview.running}
              />
            )
          }
        />
      </div>
      {direct.pending && (
        <div role="status">
          <Alert tone="info">{UI_LABELS.loadPlan.detail.calculating}</Alert>
        </div>
      )}
      {preview.running && (
        <div role="status">
          <Alert tone="info">{UI_LABELS.loadPlan.preview.running}</Alert>
        </div>
      )}
      <PlanPreviewBanner state={preview} saved={plan} savedLayouts={layouts.data} />
      <PlanNotices
        plan={plan}
        actions={actions}
        notice={notice}
        refetchFailed={query.isError}
        final={final}
        onRetry={() => void query.refetch()}
        onDismiss={() => setNotice(null)}
      />
      <PendingUnloadsCard plan={plan} />
      {editing ? (
        <PlacementEditorGate
          plan={plan}
          layouts={layouts.data}
          layoutsFailed={layouts.isError}
          onRetry={() => void layouts.refetch()}
          onExit={() => toggleEditor(false)}
        />
      ) : (
        <PlanBody
          plan={bodyPlan}
          layouts={bodyLayouts}
          layoutsFailed={!showPreview && layouts.isError}
          actions={previewing ? NO_ACTIONS : actions}
          previewControls={preview}
          previewing={previewing}
          onNotice={setNotice}
          onAcknowledge={() => setDialog("acknowledge")}
          onCalculate={direct.run}
          calculating={direct.pending}
          onEditPlacements={() => setEditing(true)}
        />
      )}
      <PlanDialogs
        plan={plan}
        dialog={dialog}
        onClose={() => setDialog(null)}
        onNotice={setNotice}
        preview={preview}
      />
    </>
  );
}

/**
 * Chi tiết kế hoạch xếp xe (docs 09 §4.2 bước 2–4): trạng thái và nút thao tác, số liệu, xe + khung 3D + bảng kiện,
 * khay kiện chưa xếp, đối chiếu. Vào trang cần `fulfillment-load-plans:VIEW_PAGE`, xem cần `:READ`, mọi thao tác cần
 * `:UPDATE` và đúng trạng thái (`loadPlanActions`) — UI-only, Backend phải re-check (BR-13, BR-14, LP-4).
 */
export function LoadPlanDetail({ id }: { id: string }) {
  return (
    <PermissionBoundary permissions={[LOAD_PLAN_PERMISSIONS.viewPage]} variant="detail">
      <div className="surface-soft surface-compact space-y-4">
        <h1 className="sr-only">{UI_LABELS.loadPlan.pageTitle}</h1>
        <DetailBody id={id} />
      </div>
    </PermissionBoundary>
  );
}
