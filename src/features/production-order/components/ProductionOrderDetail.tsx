"use client";

import { PRODUCTION_LABELS, PRODUCTION_ORDER_PERMISSIONS } from "@/constants";
import { PRODUCTION_DISPATCH_PERMISSIONS } from "@/constants/permissions";

import { usePermissionChecker } from "@/lib/auth";
import { useAuthStore } from "@/lib/auth/auth-store";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { productionOrderActions } from "@/features/production-order/lifecycle";
import { mailCanResend, mailFailureNotices } from "@/features/production-order/mail-selectors";
import {
  useProductionOrder,
  useProductionOrderDispatch,
} from "@/features/production-order/queries";

import { DelayAlertsPanel } from "@/components/backoffice/DelayAlertsPanel";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { Alert } from "@/components/shared/Alert";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { RefetchBar } from "@/components/shared/RefetchBar";

import { ActionsCard } from "./detail/ActionsCard";
import { CapacityWarning } from "./detail/CapacityWarning";
import { DetailTabs } from "./detail/DetailTabs";
import { GeneralCard } from "./detail/GeneralCard";
import { LinesCard } from "./detail/LinesCard";
import { ProductionStatusDot } from "./parts";

const COPY = PRODUCTION_LABELS.order.errorCopy;
const srTitle = <h1 className="sr-only">{PRODUCTION_LABELS.order.pageTitle}</h1>;

function DetailContent({ id }: { id: string }) {
  const can = usePermissionChecker();
  const me = useAuthStore((state) => state.user?.userId);
  const canRead = can(PRODUCTION_ORDER_PERMISSIONS.read);
  const query = useProductionOrder(id, { enabled: canRead });
  const order = query.data;
  // Chỉ khi gửi mới có phiếu và mail cho đơn vị sản xuất (BE ghi `sentAt`) — đơn huỷ từ nháp chưa gửi gì, không gọi `/dispatch`
  // (docs 17 §4.3 bước 7). Phiếu và nhật ký gửi là thông tin nội bộ của xưởng: chỉ người có `production-dispatch:READ`
  // (§C-P P-4, QUYET-DINH B6/F4) — không có thì không gọi, thẻ "Gửi cho đơn vị sản xuất" không hiện. UI-only — BE kiểm lại.
  const sent = Boolean(order?.sentAt);
  const canReadDispatch = can(PRODUCTION_DISPATCH_PERMISSIONS.read);
  const dispatch = useProductionOrderDispatch(id, 0, canRead && canReadDispatch && sent);
  useBreadcrumbLabel(id, order?.code);

  if (!canRead)
    return (
      <>
        {srTitle}
        <LoadErrorState inline error={null} kind="no-read" copy={COPY} />
      </>
    );
  if (query.isError)
    return (
      <>
        {srTitle}
        <LoadErrorState
          inline
          error={query.error}
          copy={COPY}
          onRetry={() => void query.refetch()}
        />
      </>
    );
  if (!order)
    return (
      <>
        {srTitle}
        <PageSkeleton variant="detail" />
      </>
    );

  const actions = productionOrderActions(order, { can }, dispatch.data?.channel);
  const mailFailures = mailFailureNotices(dispatch.data, order.status);
  const canResend = actions.resend && mailCanResend(dispatch.data);
  return (
    // Object page ERP (backoffice-erp-ui B10–B12): header đối tượng (mã, trạng thái, nút chính + "⋯") → cảnh báo → khung
    // hồ sơ (vòng đời + thông số) → dòng sản xuất hiện thẳng → tab nhóm ít dùng.
    <>
      <RefetchBar active={query.isFetching} label={PRODUCTION_LABELS.detail.loadingRefs} />
      <ObjectHeader
        name={order.code}
        status={<ProductionStatusDot status={order.status} />}
        statusInline
        actions={<ActionsCard order={order} actions={{ ...actions, resend: canResend }} />}
      />
      <div className="mb-5 space-y-3 empty:hidden">
        <DelayAlertsPanel salesOrderId={order.salesOrderId} productionOrderId={order.id} />
        <CapacityWarning order={order} />
        {mailFailures.map((notice) => (
          <Alert key={notice.text} tone={notice.tone}>
            {notice.text}
          </Alert>
        ))}
        {actions.startBlockedBySample && (
          <Alert tone="info">{PRODUCTION_LABELS.actions.sampleBlocksStart}</Alert>
        )}
      </div>
      <GeneralCard order={order} me={me} />
      <div className="mb-6">
        <LinesCard order={order} />
      </div>
      <DetailTabs order={order} me={me} dispatch={dispatch.data} canResend={canResend} />
    </>
  );
}

/**
 * Chi tiết Đơn sản xuất (docs 17 §4.3, §5.3) — object page ERP. Nút thao tác theo `productionOrderActions` (trạng thái
 * × quyền × người lập).
 */
export function ProductionOrderDetail({ id }: { id: string }) {
  return (
    <PermissionBoundary permissions={[PRODUCTION_ORDER_PERMISSIONS.viewPage]} variant="detail">
      <div className="surface-soft surface-compact">
        <DetailContent id={id} />
      </div>
    </PermissionBoundary>
  );
}
