import { ArrowRight } from "lucide-react";
import { Fragment } from "react";

import {
  FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS,
  ORDER_ACTION_LABELS,
  ORDER_LOADING_STARTED_NOTICE,
  ORDER_PERMISSIONS,
  ORDER_RELEASE_BLOCKER_LABELS,
  PRICING_REQUEST_PERMISSIONS,
} from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";

import { RequoteAction } from "@/components/backoffice/RequoteAction";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";

import { allowedOrderActions, orderActionContextOf } from "../lifecycle";
import { createPickingTaskHref } from "../picking-task";
import { useOrderInstallmentsSummary } from "../queries";
import { releaseBlockers } from "../release-rules";

import { CreditApproveAction } from "./credit-hold/CreditApproveAction";
import { CreditRejectAction } from "./credit-hold/CreditRejectAction";
import { useRemainderClosureGate } from "./delivery-failure/useRemainderClosureGate";
import { DANGER_ORDER, holdGuidanceFor, noActionReason, PRIMARY_ORDER } from "./order-action-rules";
import { OrderCancelAction } from "./OrderCancelAction";
import { OrderCreateTaskLink } from "./OrderCreateTaskLink";
import { OrderHoldNotice } from "./OrderHoldNotice";
import { OrderReleaseAction } from "./OrderReleaseAction";
import { OrderRemainderClosureAction } from "./OrderRemainderClosureAction";
import {
  OrderDeliveryFailureAction,
  OrderHoldAction,
  OrderResolveHoldAction,
} from "./OrderStatusActions";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth";
import type { OrderEstimateSlot } from "../estimate-slot";
import type { OrderFlowLinkItem, OrderFlowSlot } from "../flow-slot";
import type { OrderActionCode } from "../lifecycle";
import type { Order } from "../types";

interface OrderActionCardProps {
  order: Order;
  can: (code: PermissionCode) => boolean;
  /** Khe "Ước tính xếp xe" trong hộp thoại release (xem `estimate-slot.ts`). */
  estimateSlot?: OrderEstimateSlot;
  /** Hàng nút chuyển nhanh sang nhiệm vụ lấy hàng / trạm kiểm thùng / lô giao / kế hoạch / chuyến xe (WF-04). */
  flowSlot?: OrderFlowSlot;
  /** The next step of an order that is still a draft ("Lập hợp đồng"): it comes before the order's own actions. */
  lead?: ReactNode;
  /** Right under the buttons: why `lead` is off, whom the viewer stands in for. */
  leadNote?: ReactNode;
  /** "Lập báo giá bổ sung", in the menu with "Báo giá lại". */
  supplement?: ReactNode;
}

/**
 * Thao tác của đơn trên header đối tượng (backoffice-erp-ui B10): nút xếp thành hàng bên phải, dưới là việc tiếp theo,
 * thông báo tạm giữ, lý do chưa release được. Trạng thái nằm ở dòng mã đơn của header nên không lặp lại ở đây.
 * Nút do `allowedOrderActions` quyết MỘT lần (trạng thái + mã quyền + ngữ cảnh đơn: lý do giữ, đã chia
 * lô, đã đóng gói, giữ công nợ) — không rải điều kiện vòng đời trong JSX.
 * UI-only gating — Backend phải re-check (bảng chuyển trạng thái BE PR #133, OrderReleaseService,
 * CreditHoldService, Order#requireNotPacked).
 */
export function OrderActionCard({
  order,
  can,
  estimateSlot,
  flowSlot,
  lead,
  leadNote,
  supplement,
}: OrderActionCardProps) {
  const canRelease = can(ORDER_PERMISSIONS.release);
  // BE tính `onSigningPaid` từ mọi đợt ON_SIGNING. Quản lý kho thiếu quyền đọc installments vẫn cần lời giải thích.
  const payment = useOrderInstallmentsSummary(order.orderId, {
    enabled:
      canRelease &&
      !order.releaseReadiness &&
      can(PAYMENT_INSTALLMENT_PERMISSIONS.read) &&
      order.status === "Pending Payment",
  });
  // L2/L3: BE nói được xuất kho chưa (`releaseReadiness`) → nút "Xuất kho" ở dải việc tiếp theo, không ở đây. BE cũ
  // chưa trả → giữ nút ở đầu trang như trước.
  const readinessKnown = !!order.releaseReadiness;
  const allowed = allowedOrderActions(order.status, can, orderActionContextOf(order)).filter(
    (action) => !(readinessKnown && action.code === "release"),
  );
  const remainder = useRemainderClosureGate(order, allowed, can);
  const actions = remainder.actions;
  const has = (code: OrderActionCode) => actions.some((a) => a.code === code);
  const onHold = order.status === "On Hold";
  // Giữ do hệ thống: nói rõ phải xử lý ở đâu thay vì để người dùng tìm nút "Gỡ giữ" không có
  const holdGuidance =
    onHold && !has("resolve-hold") && !has("credit-approve") ? holdGuidanceFor(order, can) : null;
  const shipmentsHint =
    order.shipments.length > 0 &&
    (order.status === "Shipped" || order.status === "Partially Fulfilled") &&
    can(FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS.approve)
      ? ORDER_ACTION_LABELS.shipmentsHint
      : null;
  // Đã có thùng lên xe: nút huỷ / đổi địa chỉ ẩn → một dòng nói lý do (chỉ cho người có quyền huỷ / đổi địa chỉ)
  const loadingNotice =
    order.loadingStarted &&
    ["Packed", "On Hold", "Partially Fulfilled"].includes(order.status) &&
    (can(ORDER_PERMISSIONS.cancel) || can(ORDER_PERMISSIONS.shippingAddress))
      ? ORDER_LOADING_STARTED_NOTICE
      : null;
  const guidance = loadingNotice ?? holdGuidance ?? shipmentsHint ?? remainder.hint;
  // Lý do biết trước chưa ra lệnh xuất kho được: chỉ cho người có quyền release; nói ra thay vì ẩn nút.
  // UI-only — Backend phải re-check (docs 07 BR-01, 15 BR-07, 17 BR-02).
  const blockers = canRelease && !readinessKnown ? releaseBlockers(order, payment.data) : [];
  // Đơn đã có lệnh xuất kho mà chưa có nhiệm vụ lấy hàng: việc tiếp theo là tạo nhiệm vụ (quản lý kho của kho xuất)
  const createTaskHref = createPickingTaskHref(order, can);
  // MỘT nút chính theo việc tiếp theo; còn lại vào menu "⋯" — việc thường trước, việc phá huỷ (chữ đỏ) cuối
  const primary = createTaskHref || lead ? undefined : PRIMARY_ORDER.find(has);
  const menuCodes = [...PRIMARY_ORDER, ...DANGER_ORDER].filter(
    (code) => has(code) && code !== primary,
  );
  // "Báo giá lại" (B3.1, BR-Q23; BE `RequoteService.fromOrder`): any order not cancelled, in the menu before the
  // destructive items. UI-only — Backend phải re-check (409 REQUOTE_SOURCE_INVALID shows the BE's reason).
  const requote = order.status !== "Cancelled" && can(PRICING_REQUEST_PERMISSIONS.create);
  const dangerFrom = menuCodes.findIndex((code) => DANGER_ORDER.includes(code));
  const normalCodes = dangerFrom < 0 ? menuCodes : menuCodes.slice(0, dangerFrom);
  const dangerCodes = dangerFrom < 0 ? [] : menuCodes.slice(dangerFrom);
  const render = (code: OrderActionCode) => {
    switch (code) {
      case "release":
        return <OrderReleaseAction order={order} can={can} estimateSlot={estimateSlot} />;
      case "credit-approve":
        return <CreditApproveAction order={order} />;
      case "resolve-hold":
        return <OrderResolveHoldAction order={order} />;
      case "delivery-failure":
        return <OrderDeliveryFailureAction order={order} />;
      case "hold":
        return <OrderHoldAction order={order} />;
      case "credit-reject":
        return <CreditRejectAction order={order} />;
      case "remainder-closure":
        return <OrderRemainderClosureAction order={order} />;
      case "admin-cancel":
        return <OrderCancelAction order={order} />;
      default:
        return null;
    }
  };

  // Header: MỘT nút chính = việc cần làm ngay (tạo nhiệm vụ lấy hàng, rồi thao tác chính của đơn, rồi việc kho đầu tiên),
  // nút ▾ dính liền chứa các thao tác khác của đơn và các việc kho còn lại. Liên kết lô giao / chuyến xe / kế hoạch nằm
  // ở thẻ từng đợt giao, không ở đây.
  const renderActions = (links: readonly OrderFlowLinkItem[]) => {
    const front = createTaskHref ? <OrderCreateTaskLink href={createTaskHref} /> : lead;
    if (actions.length === 0 && !front && links.length === 0 && !requote && !supplement)
      return null;
    const flowPrimary = !front && !primary ? links[0] : undefined;
    const flowMenu = flowPrimary ? links.slice(1) : links;
    return (
      <ObjectActions
        split
        // Giữ đơn là việc chỉ làm khi có chuyện, không phải bước tiếp theo của đơn: đứng một mình thì vẫn là nút viền.
        quiet={primary === "hold" && !createTaskHref}
        menuLabel="Thao tác khác với đơn hàng"
        hasMenu={menuCodes.length > 0 || flowMenu.length > 0 || requote || !!supplement}
        primary={
          front ??
          (primary ? (
            render(primary)
          ) : flowPrimary ? (
            <ActionTrigger icon={ArrowRight} label={flowPrimary.label} href={flowPrimary.href} />
          ) : undefined)
        }
      >
        {normalCodes.map((code) => (
          <Fragment key={code}>{render(code)}</Fragment>
        ))}
        {supplement}
        {requote && <RequoteAction source={{ kind: "order", orderId: order.orderId }} />}
        {dangerCodes.map((code) => (
          <Fragment key={code}>{render(code)}</Fragment>
        ))}
        {flowMenu.map((link) => (
          <ActionTrigger key={link.key} icon={ArrowRight} label={link.label} href={link.href} />
        ))}
      </ObjectActions>
    );
  };

  return (
    <section
      aria-label="Thao tác đơn"
      className="flex w-full max-w-xl flex-col gap-2 text-left lg:items-end lg:text-right"
    >
      {flowSlot
        ? flowSlot({ orderId: order.orderId, status: order.status, children: renderActions })
        : renderActions([])}
      {leadNote}
      {onHold && <OrderHoldNotice order={order} />}
      {blockers.length > 0 && (
        <div className="border-border-default bg-bg-subtle rounded-[var(--r-sm)] border px-3 py-2 text-left text-xs">
          <p className="text-ink-primary font-medium">{ORDER_RELEASE_BLOCKER_LABELS.title}</p>
          <ul className="text-ink-secondary mt-1 space-y-0.5">
            {blockers.map((blocker) => (
              <li key={blocker.rule}>{blocker.message}</li>
            ))}
          </ul>
        </div>
      )}
      {guidance && <p className="text-ink-secondary text-xs">{guidance}</p>}
      {actions.length === 0 &&
        blockers.length === 0 &&
        !guidance &&
        !createTaskHref &&
        !lead &&
        !supplement &&
        !requote && (
          // Không hiện chữ trên header (nút "⋯" / nút chính đã đủ); screen reader vẫn được nghe vì sao không có thao tác
          <p className="sr-only">{noActionReason(order, can)}</p>
        )}
    </section>
  );
}
