/**
 * Order — feature public API.
 *
 * types.ts    → z.infer từ schemas + OrderStatus từ constants/statuses
 * schemas.ts  → zod DTO (BE OrderResponse); model-schemas.ts → model FE; history-schemas.ts → lịch sử
 * input-schemas.ts → input giữ / gỡ giữ / giao thất bại / đóng phần còn lại / giao một phần / hình thức giao
 * action-schemas.ts → input credit / huỷ; credit-hold-schemas.ts, production-schemas.ts
 * release-schemas.ts, release-errors.ts, release-rules.ts → release đơn (PR #74)
 * cancellation-request-*.ts → yêu cầu huỷ của khách: duyệt / từ chối (docs 17 §4.8, §5.4) + kết quả tất toán
 * delivery-batch-*.ts, delivery-window-*.ts → lịch giao của đơn (§5.5) + dời cửa sổ giao (§4.5, BR-28)
 * status-map.ts → BE→FE status mapping
 * api.ts      → axios calls (list, detail, admin-cancel, giữ / gỡ giữ / giao thất bại / đóng phần còn lại)
 * release-api.ts → release đơn; delivery-batch-api.ts → lịch giao (chọn đợt khi release); history-api.ts; partial-shipment-api.ts
 * action-api.ts → credit hold, Đơn sản xuất (GET /production-orders)
 * queries.ts  → React Query hooks
 * mutations.ts → mutation hooks
 * lifecycle.ts → transition table + action-gating
 * selectors.ts → pure flag derivations
 * index.ts    → barrel export
 */

// Types
export type {
  BackendOrderReadStatus,
  BackendOrderStatus,
  CreditHold,
  Order,
  OrderDto,
  OrderLine,
  OrderReadStatus,
  OrderHistoryEntry,
  OrderStatus,
  ProductionOrder,
} from "./types";

// Schemas
export {
  adminCancelOrderSchema,
  creditApprovalSchema,
  creditRejectionSchema,
} from "./action-schemas";
export {
  deliveryFailureSchema,
  holdOrderSchema,
  partialShipmentSchema,
  remainderClosureSchema,
  resolveOrderHoldSchema,
} from "./input-schemas";
export { releaseFormSchema } from "./release-schemas";
export { orderDtoSchema, orderPageDtoSchema } from "./schemas";
export type {
  AdminCancelOrderInput,
  CreditApprovalInput,
  CreditRejectionFormInput,
  CreditRejectionInput,
} from "./types";
export type { ReleaseFormValues } from "./release-schemas";

// Status mapping
export { mapBackendOrderStatus, toBackendOrderStatuses } from "./status-map";

// Lifecycle
export {
  ORDER_ACTIONS,
  ORDER_TRANSITIONS,
  allowedOrderActions,
  allowedTransitions,
  canTransition,
  isOrderTerminal,
  isTerminal,
  nextOrderStatuses,
} from "./lifecycle";
export type { OrderAction, OrderActionCode, OrderActionContext } from "./lifecycle";

// Selectors
export {
  creditHoldSummary,
  creditOverage,
  customLineCount,
  depositState,
  groupProductionOrdersByLine,
  shouldFlagOrderRow,
} from "./selectors";

/** Due rule of an installment in words: the settlement slot shows it beside the real installments. */
export { dueRuleText } from "./sales-contract-rules";

// Query hooks
export {
  orderKeys,
  useCreditHolds,
  useOrder,
  useOrderHistory,
  useOrderProductionOrders,
  useOrders,
} from "./queries";
export { useContractSummary } from "./sales-contract-esign-queries";

// Error mapping
export {
  adminCancelErrorView,
  creditDecisionErrorView,
  isProductionForbidden,
  orderActionErrorView,
} from "./errors";
export type { OrderErrorView } from "./errors";
export { releaseErrorView } from "./release-errors";

// Mutation hooks
export {
  useAdminCancelOrder,
  useApproveCreditHold,
  useRejectCreditHold,
  useReleaseOrder,
} from "./mutations";

// Khe "Ước tính xếp xe" (SCRUM-287 F3): chỗ ghép truyền vào, feature không import chéo
export type { OrderEstimateSlot, OrderEstimateSlotProps } from "./estimate-slot";
export type {
  OrderBatchFlowSlot,
  OrderBatchFlowSlotProps,
  OrderFlowLinkItem,
  OrderFlowSlot,
  OrderFlowSlotProps,
} from "./flow-slot";
export { ORDER_FLOW_STATUSES } from "./flow-slot";
export type { OrderSettlementSlot, OrderSettlementSlotProps } from "./settlement-slot";
export type {
  OrderReturnsSlot,
  OrderReturnsSlotProps,
  OrderReturnsSlotShipment,
} from "./returns-slot";

// API params
export type { ListOrderParams } from "./api";
export type { ListCreditHoldParams } from "./action-api";
export type { ReleaseOrderInput } from "./release-api";

// Components
export { CancellationRequestList } from "./components/cancellation/CancellationRequestList";
export { DeliveryFailureList } from "./components/delivery-failure/DeliveryFailureList";
export { ReleasableBatchList } from "./components/releasable-batches/ReleasableBatchList";
export { ShortfallCardList } from "./components/shortfall/ShortfallCardList";
export { RedeliveryRefundList } from "./components/delivery-failure/RedeliveryRefundList";
export { RedeliveryFeeList } from "./components/fee-entry/RedeliveryFeeList";
export { AddressSurchargeList } from "./components/fee-entry/AddressSurchargeList";
export { CreditHoldList } from "./components/credit-hold/CreditHoldList";
export { ContractsOfCustomer } from "./components/contract/ContractsOfCustomer";
export { OrderDetail } from "./components/OrderDetail";
export { OrderList } from "./components/OrderList";
export { OrdersOfCustomer } from "./components/OrdersOfCustomer";
export { OrderLoadError } from "./components/OrderLoadError";
export { OrderDetailSkeleton, OrderListPageSkeleton } from "./components/OrderSkeletons";
