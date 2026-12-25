/**
 * Order: the tabs of the detail page, which of them a viewer gets, the tab each linked section is in, and the tab the page
 * opens on.
 */

import {
  CANCELLATION_REQUEST_PERMISSIONS,
  ORDER_DETAIL_TAB_LABELS,
  ORDER_PERMISSIONS,
  ORDER_SECTIONS,
  SALES_CONTRACT_PERMISSIONS,
} from "@/constants";
import { EINVOICE_PERMISSIONS } from "@/constants/einvoice";
import { ORDER_PROGRESS_LABELS } from "@/constants/labels-progress";
import {
  PAYMENT_INSTALLMENT_PERMISSIONS,
  PAYMENT_RECEIPT_PERMISSIONS,
  PAYMENT_REFUND_PERMISSIONS,
} from "@/constants/payment";
import { RMA_PERMISSIONS } from "@/constants/returns";

import type { PermissionCode } from "@/lib/auth";
import type { Order } from "./types";

export const ORDER_DETAIL_TABS = [
  "contract",
  "delivery",
  "progress",
  "returns",
  "history",
] as const;
export type OrderDetailTab = (typeof ORDER_DETAIL_TABS)[number];
export const ORDER_DETAIL_TAB_NAMES: Record<OrderDetailTab, string> = {
  ...ORDER_DETAIL_TAB_LABELS,
  progress: ORDER_PROGRESS_LABELS.tab,
};

/**
 * What a tab is made of: the viewer needs one of these to see anything in it. A tab not listed is part of the order itself.
 * UI-only: Backend phải re-check each call.
 */
const TAB_READS: Partial<Record<OrderDetailTab, readonly PermissionCode[]>> = {
  contract: [
    SALES_CONTRACT_PERMISSIONS.read,
    PAYMENT_INSTALLMENT_PERMISSIONS.read,
    EINVOICE_PERMISSIONS.read,
    PAYMENT_REFUND_PERMISSIONS.read,
  ],
  progress: [ORDER_PERMISSIONS.read],
  returns: [CANCELLATION_REQUEST_PERMISSIONS.read, RMA_PERMISSIONS.read],
};

/** The tabs this viewer gets: one that would open on nothing is left out (backoffice-erp-ui B12). */
export function orderTabs(
  order: Pick<Order, "cancellation">,
  can: (code: PermissionCode) => boolean,
): readonly OrderDetailTab[] {
  return ORDER_DETAIL_TABS.filter((tab) => {
    // Why an order was cancelled is part of the order: whoever opens it may read that.
    if (tab === "returns" && order.cancellation) return true;
    return TAB_READS[tab]?.some(can) ?? true;
  });
}

/** Sections other screens (and the "Việc tiếp theo" strip) link to, and the tab each one is in. */
export const ORDER_SECTION_TABS: ReadonlyMap<string, OrderDetailTab> = new Map([
  [ORDER_SECTIONS.contract, "contract"],
  [ORDER_SECTIONS.payment, "contract"],
  [ORDER_SECTIONS.deliveryFailures, "delivery"],
  [ORDER_SECTIONS.shortfalls, "delivery"],
  [ORDER_SECTIONS.cancellation, "returns"],
  [ORDER_SECTIONS.cancellationRequest, "returns"],
]);

/** Whether a link to a section of the page leads anywhere for this viewer. */
export function opensSection(
  href: `#${string}`,
  order: Pick<Order, "cancellation">,
  can: (code: PermissionCode) => boolean,
): boolean {
  const tab = ORDER_SECTION_TABS.get(href.slice(1));
  return !!tab && orderTabs(order, can).includes(tab);
}

/** Trước khi đơn xác nhận, việc đang làm là hợp đồng + đợt khi ký; giữ công nợ cũng xảy ra lúc ký (docs 15 BR-06). */
const BEFORE_CONFIRMED: readonly Order["status"][] = [
  "Draft",
  "Pending Contract",
  "Pending Payment",
];

/**
 * Tab mặc định theo giai đoạn của đơn (GIAO-DIEN §4.2): trước xác nhận → hợp đồng, từ xác nhận → giao hàng, đã huỷ → trả
 * hàng & huỷ (vì sao huỷ, thoả thuận tiền). Người ghi phiếu thu mà không sửa hợp đồng (Kế toán) mở đơn vì tiền → luôn hợp
 * đồng & thanh toán. Chỉ chọn tab mở sẵn; mọi tab vẫn mở được như trước.
 */
export function defaultOrderTab(
  order: Pick<Order, "status" | "holdReason">,
  can: (code: PermissionCode) => boolean,
): OrderDetailTab {
  if (can(PAYMENT_RECEIPT_PERMISSIONS.create) && !can(SALES_CONTRACT_PERMISSIONS.update))
    return "contract";
  if (order.status === "Cancelled") return "returns";
  const contractStage =
    BEFORE_CONFIRMED.includes(order.status) ||
    (order.status === "On Hold" && order.holdReason === "CREDIT");
  return contractStage ? "contract" : "delivery";
}
