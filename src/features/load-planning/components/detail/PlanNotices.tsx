import Link from "next/link";

import { ADMIN_ROUTES, LOAD_PLAN_RIDE_LABELS, LOAD_PLAN_STATUS, UI_LABELS } from "@/constants";
import { statusLabelVi } from "@/lib/status-map";
import { planRideWarnings } from "@/features/load-planning/ride-together";
import { BackToOrderList } from "@/components/backoffice/BackToOrder";
import { Alert } from "@/components/shared/Alert";
import { Button } from "@/components/ui/button";

import type { LoadPlanActions } from "@/features/load-planning/lifecycle";
import type { PlanDetail } from "@/features/load-planning/plan-types";

const L = UI_LABELS.loadPlan.detail;

/**
 * Các thông báo đầu trang: lỗi của thao tác không nằm trong hộp thoại (tính lại xe, 409 OPTIMISTIC_LOCK đã tải
 * lại…), tải lại ngầm thất bại, xe cần tính lại, và lý do trang chỉ xem (thiếu quyền hoặc kế hoạch đã kết thúc).
 */
export function PlanNotices({
  plan,
  actions,
  notice,
  refetchFailed,
  final,
  onRetry,
  onDismiss,
}: {
  plan: PlanDetail;
  actions: LoadPlanActions;
  notice: string | null;
  refetchFailed: boolean;
  final: boolean;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  const canWrite = Object.values(actions).some((value) => value === true);
  const needsRecalc = plan.vehicles.some((vehicle) => vehicle.needsRecalculation);
  // Sau khi chốt, mỗi xe là một chuyến xe (docs 09 §4.2 bước 5): nói bước tiếp và mở thẳng chuyến (S16-6)
  const loads = plan.vehicles.flatMap((vehicle) => (vehicle.load ? [vehicle.load] : []));
  // D58 §2.H: hàng giao lại kèm đợt sau chưa đi cùng đợt — BE từ chối khi xác nhận kế hoạch / bàn giao
  const rides = final ? [] : planRideWarnings(plan);
  return (
    <div className="space-y-2 empty:hidden">
      {notice && (
        <Alert tone="danger">
          {notice}{" "}
          <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={onDismiss}>
            {UI_LABELS.loadPlan.detail.dismiss}
          </Button>
        </Alert>
      )}
      {refetchFailed && (
        <Alert tone="warning">
          {L.refetchFailed}{" "}
          <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={onRetry}>
            {UI_LABELS.common.retry}
          </Button>
        </Alert>
      )}
      {/* Đã chốt: MỘT dòng — chuyến xe (mã + trạng thái, mỗi mã là liên kết), nút mở chuyến khi chỉ có một chuyến, rồi "Về đơn"
          của từng đơn để làm bước kế tiếp, không tự chuyển trang (WEB-BACK-0303) */}
      {plan.status === LOAD_PLAN_STATUS.CONFIRMED && loads.length > 0 && (
        <Alert tone="info" className="[&>div]:min-w-0 [&>div]:flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span>
              {L.confirmed.loads}:{" "}
              {loads.map((load, index) => (
                <span key={load.loadId}>
                  {index > 0 && ", "}
                  <Link
                    href={ADMIN_ROUTES.loads.detail(load.loadId)}
                    className="text-accent-text font-mono hover:underline"
                  >
                    {load.code}
                  </Link>
                  {" · "}
                  {statusLabelVi(load.status, "shipment") ?? load.status}
                </span>
              ))}
            </span>
            <span className="ml-auto flex flex-wrap items-center gap-2">
              {loads.length === 1 && loads[0] && (
                <Button
                  size="sm"
                  asChild
                  className="order-last h-(--action-h) rounded-(--action-radius) px-(--action-px)"
                >
                  <Link href={ADMIN_ROUTES.loads.detail(loads[0].loadId)}>{L.confirmed.open}</Link>
                </Button>
              )}
              <BackToOrderList orders={plan.shipments} className="contents" quiet />
            </span>
          </div>
        </Alert>
      )}
      {plan.status === LOAD_PLAN_STATUS.CONFIRMED && loads.length === 0 && (
        <BackToOrderList orders={plan.shipments} />
      )}
      {needsRecalc && !final && <Alert tone="warning">{L.needsRecalculationAlert}</Alert>}
      {rides.length > 0 && (
        <Alert tone="warning" title={LOAD_PLAN_RIDE_LABELS.warningsTitle}>
          <ul className="space-y-0.5">
            {rides.map((warning) => (
              <li key={`${warning.kind}-${warning.code}`}>
                {warning.kind === "not-in-plan"
                  ? LOAD_PLAN_RIDE_LABELS.notInPlan(warning.code)
                  : LOAD_PLAN_RIDE_LABELS.apart(warning.code, warning.companions.join(", "))}
              </li>
            ))}
          </ul>
        </Alert>
      )}
      {final && <Alert tone="info">{L.finalState}</Alert>}
      {!final && !canWrite && <Alert tone="info">{L.viewOnly}</Alert>}
    </div>
  );
}
