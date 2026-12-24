/**
 * Root query key của các feature bán hàng / sản xuất — một nguồn duy nhất cho invalidation
 * liên module (feature không import chéo nhau). Giá trị PHẢI trùng `createQueryKeys(...)` của
 * feature sở hữu dữ liệu; có test đối chiếu ở `query-roots.test.ts`.
 */

import { BANK_LEDGER_QUERY_ROOT } from "@/constants/bank-ledger";
import { INVENTORY_QUERY_KEYS } from "@/constants/inventory";
import { MARGIN_POLICY_KEYS } from "@/constants/margin-policy";
import { PLATE_SET_QUERY_ROOT } from "@/constants/plate-set";

export const QUERY_ROOTS = {
  customers: ["customers"],
  quotes: ["quotes"],
  /** = `chatKeys.all` (features/chat) — đóng / lập báo giá từ yêu cầu thiết kế đổi thẻ trong hội thoại. */
  chat: ["chat"],
  /** = `projectQuoteRequestKeys.all` (features/design-quote-request) — gộp / từ chối yêu cầu gộp đổi hộp yêu cầu. */
  projectQuoteRequests: ["design-project-quote-requests"],
  /** = `orderKeys.all` (features/order). */
  orders: ["orders"],
  /** = `einvoiceKeys.all` (features/einvoice) — hoá đơn điện tử theo lần giao (docs 21). */
  einvoices: ["einvoices"],
  /** = `refundKeys.all` (features/payment) — duyệt hoàn tiền trả hàng sinh số phải hoàn (docs 15 §4.5). */
  paymentRefunds: ["payment-refunds"],
  /** = `installmentKeys.all` (features/payment) — hoàn tiền trả hàng cấn trừ vào các đợt còn nợ. */
  paymentInstallments: ["payment-installments"],
  /** = `myOrderKeys.all` (features/customer-order). */
  myOrders: ["my-orders"],
  /** = `fulfillmentKeys.all` (features/fulfillment) — danh sách lấy hàng / đóng gói. */
  fulfillmentTasks: ["fulfillment-tasks"],
  /** = `stockKeys.all` (features/inventory) — tồn theo SKU / lô / vị trí. */
  inventoryStock: [INVENTORY_QUERY_KEYS.stock],
  /** = `stockReservationKeys.all` (features/inventory) — phiếu giữ hàng. */
  inventoryReservations: [INVENTORY_QUERY_KEYS.reservations],
  /** = `bankLedgerKeys.all` (features/bank-ledger) — gán / bỏ qua giao dịch ngân hàng đổi pill "Khớp" của Sổ dòng tiền. */
  bankLedger: [BANK_LEDGER_QUERY_ROOT],
  /** = `costSheetKeys.all` (features/cost-sheet) — a margin policy save moves the band each sheet's breaks show. */
  costSheets: ["cost-sheets"],
  /** = `pricingRequestKeys.all` (features/pricing-request) — entering costs moves a request to COSTED (HOP-DONG-API 18/12). */
  pricingRequests: ["pricing-requests"],
  /** = `marginPolicyKeys.all` (features/margin-policy) — a sheet's margin override is written to the policy's history. */
  marginPolicy: [MARGIN_POLICY_KEYS.root],
  /** = `plateSetKeys.all` (features/plate-set) — a saved plate price fills in the sets that waited for one. */
  plateSets: [PLATE_SET_QUERY_ROOT],
  /** = `designKeys.all` (features/design-review) — a design's approval shows the price of one plate. */
  designs: ["designs"],
} as const satisfies Record<string, readonly [string]>;
