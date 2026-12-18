/**
 * Hàng việc của kho và sản xuất (Quản lý kho, Nhân viên kho, Điều phối sản xuất — bố cục "Tất cả chức năng"). Chỉ giữ
 * hàng có màn danh sách đọc đúng bộ lọc trên URL và đếm được bằng chính endpoint của màn đó (trang cỡ 1); hàng chỉ có
 * ở màn theo từng kho (lấy hàng, cất hàng, kiểm thùng, kiểm kê, trả về vị trí) đã nằm ở "Tổng quan sàn kho" của kho đang
 * chọn nên không lặp lại ở đây. Quyền gồm cả quyền làm việc của hàng — hàng không hứa việc người xem không làm được.
 */
import { ADMIN_ROUTES, PRODUCTION_SAMPLE_API } from "@/constants";
import { WORK_QUEUE_API as API, WORK_QUEUE_LABELS } from "@/constants/dashboard";
import { INVENTORY_ROUTES } from "@/constants/inventory";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";
import {
  DESIGN_PERMISSIONS,
  FULFILLMENT_DISPATCH_PERMISSIONS,
  GOODS_RECEIPT_PERMISSIONS,
  INVENTORY_PERMISSIONS,
  LOAD_PLAN_PERMISSIONS,
  ORDER_PERMISSIONS,
  ORDER_SHIPPING_WAREHOUSE_PERMISSIONS,
  PRODUCTION_ORDER_PERMISSIONS,
  PRODUCTION_SCHEDULE_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
} from "@/constants/permissions";
import { RETURN_ROUTES } from "@/constants/returns";
import { LOAD_STATUS, RECEIPT_STATUS_BY_API } from "@/constants/statuses";

import { row } from "./work-queue-row";
import { plateSetsExpiringRow, pricingRoutingRows } from "./work-queues-costing";
import { officeRows } from "./work-queues-office";

import type { WorkQueueCardDef } from "./work-queue-row";

const R = WORK_QUEUE_LABELS.rows;

export function operationsCards(today: string): WorkQueueCardDef[] {
  const receive = [GOODS_RECEIPT_PERMISSIONS.read, GOODS_RECEIPT_PERMISSIONS.update];
  const dispatch = [SHIPMENT_PERMISSIONS.read, FULFILLMENT_DISPATCH_PERMISSIONS.update];
  const loads = (key: string, label: string, status: string) =>
    row(key, label, dispatch, API.loads, { status }, ADMIN_ROUTES.loads.list);
  const sample = (key: string, label: string, state: string) =>
    row(
      key,
      label,
      // Trang "Việc mẫu in" chỉ cần `production-orders:READ` (như BE); hàng việc còn đòi `:UPDATE` — không hứa việc người
      // xem không làm được
      [PRODUCTION_ORDER_PERMISSIONS.read, PRODUCTION_ORDER_PERMISSIONS.update],
      PRODUCTION_SAMPLE_API.queue,
      { state },
      ADMIN_ROUTES.productionOrders.sampleQueue,
    );
  // ASSUMPTION: ShipmentController.list filters status only; no filter for HANDED_OVER / DELIVERY_FAILED awaiting manual outcome. Do not count all failures as outstanding outcomes.
  // ASSUMPTION: ReturnRequestController.list has no receiptOpenable / receiptDraftOpen filter. No exact queue for "Hàng trả chờ mở phiếu nhập".
  return [
    officeRows(today),
    {
      key: "receiving",
      rows: [
        // Danh sách phiếu nhận giữ `status` trên URL bằng nhãn FE ("Draft") và gửi BE `status=DRAFT`
        row(
          "receipts-draft",
          R.receiptsDraft,
          receive,
          API.goodsReceipts,
          { status: "DRAFT" },
          ADMIN_ROUTES.receipts.list,
          { linkParams: { status: RECEIPT_STATUS_BY_API.DRAFT } },
        ),
        // Tab "Đang nhận" (mặc định) của phiếu nhập hàng hoàn gửi đúng `status=DRAFT`
        row(
          "return-receipts-draft",
          R.returnReceiptsDraft,
          receive,
          API.returnReceipts,
          { status: "DRAFT" },
          RETURN_ROUTES.receipts.list,
          { linkParams: { tab: "draft" } },
        ),
      ],
    },
    {
      key: "stock",
      rows: [
        // Bốn mắt (docs 20): chỉ người giữ quyền duyệt thấy hàng chờ duyệt
        row(
          "adjustments-pending",
          R.adjustmentsPending,
          [INVENTORY_PERMISSIONS.adjustmentRead, INVENTORY_PERMISSIONS.adjustmentApprove],
          API.stockAdjustments,
          { status: "PENDING_APPROVAL" },
          INVENTORY_ROUTES.adjustments,
        ),
      ],
    },
    {
      key: "dispatch",
      rows: [
        // Soát luồng L7: đúng các đơn mà nút "Xuất kho" trên trang đơn đang bật (BE `releaseReadiness.releasable`); màn
        // đích đọc cùng lệnh. Chỉ người ra lệnh xuất kho (Quản lý kho của kho xuất) — BE kiểm lại quyền và phạm vi kho.
        row(
          "batches-releasable",
          R.batchesReleasable,
          [ORDER_PERMISSIONS.release],
          API.releasableBatches,
          // Màn đích mở ở Tất cả: liên kết mang `status=RELEASABLE` để tập hiện ra đúng tập hàng việc đếm
          { status: "RELEASABLE" },
          ADMIN_ROUTES.orders.releasableBatches,
          { field: "total", hint: F.releaseKinds },
        ),
        // BE không có lọc "chưa vào chuyến" — hàng chỉ nói đúng trạng thái, người lập kế hoạch chuyến xe mới thấy
        row(
          "shipments-ready",
          R.shipmentsReady,
          [SHIPMENT_PERMISSIONS.read, LOAD_PLAN_PERMISSIONS.create],
          API.shipments,
          { status: "READY_TO_DISPATCH" },
          ADMIN_ROUTES.shipments.list,
        ),
        // Docs 09 §5.2 (XR-2): chuyến chờ phân xe & tài xế, chuyến đã phân xe chờ in bộ chứng từ + bàn giao
        loads("loads-planned", R.loadsPlanned, LOAD_STATUS.PLANNED),
        loads("loads-assigned", R.loadsAssigned, LOAD_STATUS.ASSIGNED),
      ],
    },
    {
      key: "production",
      rows: [
        // Soát luồng L5/L6: đợt thiếu hàng chưa có đơn sản xuất phủ mà đơn đã có kho xuất (đợt chờ Sale chọn kho chưa lập
        // được — tab "Cần lập" xếp riêng). Mở tab "Cần lập" của trang Đơn sản xuất (cùng các dòng `shortBatches`).
        row(
          "po-needed",
          R.poNeeded,
          [
            PRODUCTION_ORDER_PERMISSIONS.viewPage,
            PRODUCTION_SCHEDULE_PERMISSIONS.read,
            PRODUCTION_ORDER_PERMISSIONS.create,
          ],
          API.shortBatches,
          {},
          ADMIN_ROUTES.productionOrders.list,
          { field: "drawableTotal", linkParams: { tab: "batches" } },
        ),
        // `tab=all`: không có tab thì người giữ quyền lịch sản xuất mở tab "Cần lập", không phải danh sách đơn
        row(
          "production-drafts",
          R.productionDrafts,
          [
            PRODUCTION_ORDER_PERMISSIONS.viewPage,
            PRODUCTION_ORDER_PERMISSIONS.read,
            PRODUCTION_ORDER_PERMISSIONS.update,
          ],
          API.productionOrders,
          { status: "DRAFT" },
          ADMIN_ROUTES.productionOrders.list,
          { linkParams: { tab: "all", status: "DRAFT" } },
        ),
        // Việc mẫu in (D137): ba ngăn của màn "Việc mẫu in", đếm bằng chính endpoint của màn (trang cỡ 1, cùng `state`)
        sample("sample-needs-media", F.sampleNeedsMedia, "NEEDS_MEDIA"),
        sample("sample-needs-round", R.sampleNeedsRound, "NEEDS_ROUND"),
        sample("sample-reprint", R.sampleReprint, "REPRINT_REQUESTED"),
        sample("sample-awaiting-customer", R.sampleAwaitingCustomer, "AWAITING_CUSTOMER"),
        // Hàng chờ duyệt thiết kế theo dự án (docs 12 §4.10): BE trả mọi vòng, `status=WAITING` chỉ lấy vòng đang chờ
        row(
          "design-review-rounds",
          R.designReviewRounds,
          [DESIGN_PERMISSIONS.approve],
          API.designReviewRounds,
          { status: "WAITING" },
          ADMIN_ROUTES.designReviewRounds.list,
        ),
        // Yêu cầu xin giá chờ chọn xưởng & kho (HOP-DONG-API §3)
        ...pricingRoutingRows(),
        // Đơn đã xác nhận chờ chọn kho xuất (soát luồng L3/L4): từ 18/12 việc của Điều phối, người giữ
        // `sales-order-shipping-warehouses:UPDATE` (HOP-DONG-API §8.2, §11); danh sách đơn đọc đúng cờ trên URL.
        row(
          "orders-awaiting-warehouse",
          R.ordersAwaitingWarehouse,
          [ORDER_PERMISSIONS.read, ORDER_SHIPPING_WAREHOUSE_PERMISSIONS.update],
          API.orders,
          { awaitingShippingWarehouse: "true" },
          ADMIN_ROUTES.orders.list,
        ),
        plateSetsExpiringRow(),
      ],
    },
  ];
}
