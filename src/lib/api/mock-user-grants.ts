/**
 * Quyền của từng tài khoản demo (USE_MOCK=true) — dùng chung cho BFF mock (`/identity/me/permissions`,
 * server) và mock backend phía client (`lib/api/mock-routes-*`, cổng quyền thay `@RequiresPermission`).
 * Không import `server-only` để mock backend đọc được. Tính theo userId, KHÔNG suy từ tên vai trò.
 */

import { ASSISTANT_PERMISSIONS } from "@/constants/assistant";
import { BANK_TRANSACTION_PERMISSIONS } from "@/constants/bank-transaction";
import { CONTRACT_ESIGN_PERMISSIONS } from "@/constants/contract-esign";
import { EINVOICE_PERMISSIONS, EINVOICE_SETTINGS_PERMISSIONS } from "@/constants/einvoice";
import {
  PAYMENT_INSTALLMENT_PERMISSIONS,
  PAYMENT_RECEIPT_PERMISSIONS,
  RECEIVABLES_REPORT_PERMISSIONS,
} from "@/constants/payment";
import {
  ADDRESS_SUGGESTION_PERMISSIONS,
  ATTRIBUTE_PERMISSIONS,
  CANCELLATION_REQUEST_PERMISSIONS,
  CATALOG_LISTING_PERMISSIONS,
  CHAT_INTERNAL_REQUEST_PERMISSIONS,
  CHAT_PERMISSIONS,
  CONSOLIDATION_SETTING_PERMISSIONS,
  CREDIT_HOLD_PERMISSIONS,
  CUSTOMER_ADDRESS_PERMISSIONS,
  CUSTOMER_CREDIT_PROFILE_PERMISSIONS,
  CUSTOMER_LEGAL_PROFILE_PERMISSIONS,
  CUSTOMER_PERMISSIONS,
  PRICING_REQUEST_PERMISSIONS,
  PRICING_ROUTE_PERMISSIONS,
  COST_SHEET_PERMISSIONS,
  REDELIVERY_FEE_PERMISSIONS,
  ADDRESS_CHANGE_FEE_PERMISSIONS,
  TAX_RATE_PERIOD_PERMISSIONS,
  CUSTOMER_HISTORY_PERMISSIONS,
  MARGIN_POLICY_PERMISSIONS,
  MARGIN_REPORT_PERMISSIONS,
  PLATE_PRICE_PERMISSIONS,
  PLATE_SET_PERMISSIONS,
  CUSTOMIZATION_TEMPLATE_PERMISSIONS,
  CYCLE_COUNT_PERMISSIONS,
  DESIGN_LIBRARY_PERMISSIONS,
  DESIGN_PERMISSIONS,
  DESIGN_QUOTE_REQUEST_PERMISSIONS,
  DRIVER_PERMISSIONS,
  EINVOICE_SCOPE_PERMISSIONS,
  FREIGHT_BUDGET_SETTING_PERMISSIONS,
  FULFILLMENT_CONTROLLED_CANCELLATION_PERMISSIONS,
  FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS,
  FULFILLMENT_DISPATCH_PERMISSIONS,
  FULFILLMENT_PACKAGE_PERMISSIONS,
  FULFILLMENT_PACKING_PERMISSIONS,
  FULFILLMENT_PICK_PERMISSIONS,
  FULFILLMENT_PICKING_PERMISSIONS,
  FULFILLMENT_TASK_ASSIGNMENT_PERMISSIONS,
  FULFILLMENT_TASK_OVERSIGHT_PERMISSIONS,
  FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS,
  FULFILLMENT_WAYBILL_IMPORT_PERMISSIONS,
  GOODS_RECEIPT_PERMISSIONS,
  IDENTITY_PERMISSIONS,
  INVENTORY_ITEM_PERMISSIONS,
  INVENTORY_OVERVIEW_PERMISSIONS,
  INVENTORY_PERMISSIONS,
  LOAD_ESTIMATE_PERMISSIONS,
  LOAD_PLAN_PERMISSIONS,
  ORDER_DELIVERY_BATCH_PERMISSIONS,
  ORDER_PERMISSIONS,
  ORDER_SHIPPING_WAREHOUSE_PERMISSIONS,
  PAYMENT_REFUND_PERMISSIONS,
  PO_PERMISSIONS,
  PRODUCT_PERMISSIONS,
  PRODUCT_TAXONOMY_PERMISSIONS,
  PRODUCTION_DISPATCH_PERMISSIONS,
  PRODUCTION_ORDER_PERMISSIONS,
  PRODUCTION_SCHEDULE_PERMISSIONS,
  PUTAWAY_TASK_PERMISSIONS,
  PUTAWAY_TRIP_PERMISSIONS,
  QC_TASK_PERMISSIONS,
  QUOTE_PERMISSIONS,
  QUOTE_PRICE_APPROVAL_PERMISSIONS,
  REPORTING_FINANCE_PERMISSIONS,
  REPORTING_PERMISSIONS,
  SALES_CONTRACT_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
  STANDARD_PRICE_PERMISSIONS,
  STOCK_PACKAGE_PERMISSIONS,
  SUPPLIER_PERMISSIONS,
  VARIANT_PERMISSIONS,
  VEHICLE_PERMISSIONS,
  VEHICLE_TYPE_PERMISSIONS,
  WAREHOUSE_LOCATION_PERMISSIONS,
  WAREHOUSE_PERMISSIONS,
} from "@/constants/permissions";
import { RETURN_RECEIPT_APPROVAL_PERMISSIONS } from "@/constants/returns";
import {
  OWNER_CHANGE_REQUEST_PERMISSIONS,
  SALES_LEAD_PERMISSIONS,
  SALES_OWNER_PERMISSIONS,
  SALES_WORKLOAD_PERMISSIONS,
  STAFF_COVER_PERMISSIONS,
} from "@/constants/sales-owner";
import { WAREHOUSE_FLOOR_PERMISSIONS } from "@/constants/warehouse-floor";

import { BE_ROLE_SEED_GRANTS } from "./mock-role-seed-grants";
import { SYSTEM_ADMIN_SEED_GRANTS } from "./mock-role-seed-grants-admin";

import type { PermissionCode } from "@/lib/auth/me-permissions";

// Seed BE V20260903000100: goods-receipts VIEW_PAGE/READ/CREATE/UPDATE cho WAREHOUSE_STAFF,
// WAREHOUSE_MANAGER, PROCUREMENT_STAFF; QC_STAFF chỉ VIEW_PAGE/READ + qc-tasks:APPROVE.
// WAREHOUSE_STAFF KHÔNG có purchase-orders:READ (đã chốt giữ nguyên seed, SCRUM-436).
const GR = GOODS_RECEIPT_PERMISSIONS;
const QC = QC_TASK_PERMISSIONS;
const GR_WORK = [GR.viewPage, GR.read, GR.create, GR.update];
// fulfillment-shipments VIEW_PAGE/READ cho WAREHOUSE_STAFF / MANAGER / ORDER_COORDINATOR (ghi đã tách ra
// các resource fulfillment-dispatch / -load-cancellations / -delivery-outcomes, BE PR #148).
const SHIP = Object.values(SHIPMENT_PERMISSIONS);

// Seed BE V20260903000100 + V20260919001300 + V20261022000200 (fulfillment, BE PR #148):
// - đọc: WAREHOUSE_STAFF / WAREHOUSE_MANAGER có pick-lists VIEW_PAGE/READ + packages VIEW_PAGE/READ;
//   QC_STAFF có pick-lists:READ + packages:READ (không VIEW_PAGE).
// - ghi, mỗi nhóm một resource riêng (xem các tập quyền bên dưới).
const PICK = FULFILLMENT_PICK_PERMISSIONS;
const PACK = FULFILLMENT_PACKAGE_PERMISSIONS;
const TA = Object.values(FULFILLMENT_TASK_ASSIGNMENT_PERMISSIONS);
const OVERSIGHT = Object.values(FULFILLMENT_TASK_OVERSIGHT_PERMISSIONS);
const PICKING = Object.values(FULFILLMENT_PICKING_PERMISSIONS);
const PACKING_WORK = [FULFILLMENT_PACKING_PERMISSIONS.read, FULFILLMENT_PACKING_PERMISSIONS.update];
const PACKING_ALL = Object.values(FULFILLMENT_PACKING_PERMISSIONS);
const DISPATCH = Object.values(FULFILLMENT_DISPATCH_PERMISSIONS);
// V20261108001500: đặt xe hàng loạt từ file (nhân viên kho + quản lý kho); quyền sửa mã vận đơn đã bỏ (04/12/2026)
const WAYBILL_IMPORT = Object.values(FULFILLMENT_WAYBILL_IMPORT_PERMISSIONS);
// Seed BE V20261029007100 (SCRUM-474 UNLOAD-DESIGN): huỷ có kiểm soát + xác nhận dỡ kiện không quét — chỉ quản lý kho.
const CONTROLLED_CANCEL = Object.values(FULFILLMENT_CONTROLLED_CANCELLATION_PERMISSIONS);
// Seed BE #569: ghi mốc hành trình (UPDATE) — Quản lý kho, System Admin
const TRACKING_MILESTONE = Object.values(FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS);
const OUTCOME = FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS;
// Seed BE V20261022000700 (BE PR #153): fulfillment-vehicle-types VIEW_PAGE + READ cho WAREHOUSE_STAFF /
// WAREHOUSE_MANAGER / ORDER_COORDINATOR / SYSTEM_ADMIN; UPDATE chỉ WAREHOUSE_MANAGER / SYSTEM_ADMIN.
const VT = VEHICLE_TYPE_PERMISSIONS;
const VEHICLE_TYPE_READ = [VT.viewPage, VT.read];
const VEHICLE_TYPE_ALL = Object.values(VT);
// Seed BE V20270327000200 (XR-1): fulfillment-vehicles chép đúng quyền của fulfillment-vehicle-types.
const VEHICLE_READ = [VEHICLE_PERMISSIONS.viewPage, VEHICLE_PERMISSIONS.read];
const VEHICLE_ALL = Object.values(VEHICLE_PERMISSIONS);
// Seed BE V20270328000300 (kế hoạch P1): fulfillment-drivers chép đúng quyền của fulfillment-vehicles — vai trò đọc xe
// thì đọc tài xế, vai trò sửa xe thì sửa tài xế. Vai trò DRIVER chưa có quyền nào.
const DRIVER_READ = [DRIVER_PERMISSIONS.viewPage, DRIVER_PERMISSIONS.read];
const DRIVER_ALL = Object.values(DRIVER_PERMISSIONS);
// Seed BE V20261022001200 (BE PR #160): fulfillment-load-estimates CREATE + READ cho ORDER_COORDINATOR /
// WAREHOUSE_MANAGER / SYSTEM_ADMIN (không có dispatcher; WAREHOUSE_STAFF không có).
const LOAD_ESTIMATE = Object.values(LOAD_ESTIMATE_PERMISSIONS);
// Seed BE V20261022001300 (BE PR #161): fulfillment-load-plans VIEW_PAGE + READ cho WAREHOUSE_STAFF /
// WAREHOUSE_MANAGER / ORDER_COORDINATOR / SYSTEM_ADMIN; CREATE + UPDATE chỉ WAREHOUSE_STAFF / WAREHOUSE_MANAGER /
// SYSTEM_ADMIN (docs 09 §2: nhân viên điều phối kho lập và chốt kế hoạch).
const LP = LOAD_PLAN_PERMISSIONS;
const LOAD_PLAN_READ = [LP.viewPage, LP.read];
const LOAD_PLAN_ALL = Object.values(LP);
// Seed BE (baseline + V20261124000100): warehouse-putaway-tasks VIEW_PAGE/READ/UPDATE và warehouse-putaway-trips
// VIEW_PAGE/READ/UPDATE cho WAREHOUSE_STAFF; APPROVE của chuyến (đóng chuyến người khác) chỉ WAREHOUSE_MANAGER /
// SYSTEM_ADMIN (docs 05 §2).
const PUTAWAY_TASKS = Object.values(PUTAWAY_TASK_PERMISSIONS);
const PUTAWAY_FLOOR = [
  ...PUTAWAY_TASKS,
  PUTAWAY_TRIP_PERMISSIONS.viewPage,
  PUTAWAY_TRIP_PERMISSIONS.read,
  PUTAWAY_TRIP_PERMISSIONS.update,
];
const PUTAWAY_ALL = [...PUTAWAY_TASKS, ...Object.values(PUTAWAY_TRIP_PERMISSIONS)];
// WAREHOUSE_STAFF: lấy hàng + đóng gói (READ/UPDATE) + xếp xe / bàn giao + cất hàng.
const FLOOR_WORK = [
  ...PICKING,
  ...PACKING_WORK,
  ...DISPATCH,
  ...WAYBILL_IMPORT,
  ...LOAD_PLAN_ALL,
  ...PUTAWAY_FLOOR,
];
// WAREHOUSE_MANAGER: toàn bộ nhóm kho + gán / giám sát task, kiểm tra lại thiết kế, bên vận chuyển, sửa mã vận đơn,
// ghi nhận hàng hoàn (delivery-outcomes:UPDATE, không có APPROVE).
const MANAGER_WORK = [
  ...PICKING,
  ...PACKING_ALL,
  ...DISPATCH,
  ...TA,
  ...OVERSIGHT,
  ...TRACKING_MILESTONE,
  ...WAYBILL_IMPORT,
  ...CONTROLLED_CANCEL,
  ...VEHICLE_TYPE_ALL,
  ...VEHICLE_ALL,
  ...DRIVER_ALL,
  ...LOAD_ESTIMATE,
  ...LOAD_PLAN_ALL,
  ...PUTAWAY_ALL,
  OUTCOME.update,
];
// ORDER_COORDINATOR: gán / giám sát task + ghi nhận kết quả giao (đã giao / thất bại cần APPROVE).
const COORDINATOR_WORK = [
  ...TA,
  ...OVERSIGHT,
  ...Object.values(OUTCOME),
  ...VEHICLE_TYPE_READ,
  ...VEHICLE_READ,
  ...DRIVER_READ,
  ...LOAD_ESTIMATE,
  ...LOAD_PLAN_READ,
];
const INV = INVENTORY_PERMISSIONS;
// Seed BE V20260928006000: ECOMMERCE_ADMIN có product-attributes và product-variants đủ quyền (admin mock
// là System Admin: toàn quyền như mọi nhóm khác ở đây).
const PRODUCT_STRUCTURE = [
  ...Object.values(VARIANT_PERMISSIONS),
  ...Object.values(ATTRIBUTE_PERMISSIONS),
];
// Seed BE: WAREHOUSE_STAFF / INVENTORY_PLANNER giữ inventory-stock-items:READ/UPDATE; WAREHOUSE_STAFF thêm warehouse-locations:READ (V20260928006000).
// Sổ kho + phiếu điều chỉnh: VIEW_PAGE + READ cho WAREHOUSE_STAFF (V20261013000200) và INVENTORY_PLANNER
// (sổ kho V20260903000100, phiếu điều chỉnh V20261014001200).
const INVENTORY_FLOOR = [
  INV.adjustmentViewPage,
  INV.adjustmentRead,
  INV.movementViewPage,
  INV.stockUpdate,
  INV.stockRead,
  INV.movementRead,
];
const INVENTORY_ALL = Object.values(INV);
// Seed BE V20260903000100 / V20261023000300 / V20261028001000: WAREHOUSE_MANAGER đủ quyền phiếu kiểm kê
// (`inventory-cycle-counts`); WAREHOUSE_STAFF xem + đếm (VIEW_PAGE, READ, UPDATE), không lập / duyệt.
const CC = CYCLE_COUNT_PERMISSIONS;
const CYCLE_COUNT_ALL = Object.values(CC);
const CYCLE_COUNT_COUNTER = [CC.viewPage, CC.read, CC.update];
// Seed BE V20260903000100: WAREHOUSE_STAFF / MANAGER đọc tồn + giữ chỗ; INVENTORY_PLANNER và
// QC_STAFF chỉ đọc tồn (inventory-stock-items VIEW_PAGE/READ).
const OV = INVENTORY_OVERVIEW_PERMISSIONS;
const STOCK_READ = [OV.stockViewPage, OV.stockRead];
const OVERVIEW_ALL = Object.values(OV);
const FULFILLMENT_READ = [...Object.values(PICK), ...Object.values(PACK)];
// Seed V20260928006000: warehouse-warehouses READ (danh mục kho) cho WAREHOUSE_MANAGER / STAFF,
// INVENTORY_PLANNER, PROCUREMENT_STAFF; V20261017000800 thêm SALES_STAFF — không có QC_STAFF.
const WAREHOUSE_READ = WAREHOUSE_PERMISSIONS.read;
// Seed BE V20260928006000 (BE PR #119): hồ sơ hàng tồn — WAREHOUSE_MANAGER / INVENTORY_PLANNER mọi
// quyền, WAREHOUSE_STAFF / PROCUREMENT_STAFF chỉ VIEW_PAGE + READ; role catalog không có.
const ITEM = INVENTORY_ITEM_PERMISSIONS;
const ITEM_READ = [ITEM.viewPage, ITEM.read];
const ITEM_ALL = Object.values(ITEM);
// Seed BE V20261020000700 (SCRUM-473): thùng có LPN — WAREHOUSE_MANAGER mọi quyền, WAREHOUSE_STAFF xem + in / in
// lại nhãn (VIEW_PAGE, READ, CREATE), INVENTORY_PLANNER / QC_STAFF chỉ xem.
const SP = STOCK_PACKAGE_PERMISSIONS;
const STOCK_PACKAGE_READ = [SP.viewPage, SP.read];
const STOCK_PACKAGE_STAFF = [...STOCK_PACKAGE_READ, SP.create];
const STOCK_PACKAGE_ALL = Object.values(SP);
// Seed V20260919001600: customer-customers cho ECOMMERCE_ADMIN / SALES_STAFF — FE chỉ dùng READ (ô chọn khách).
// (Bảng giá khách `catalog-customer-prices` đã bỏ, V20270420002200.)
const CUSTOMER_LOOKUP = CUSTOMER_PERMISSIONS.read;
// Seed BE V20261230000100 (catalog-standard-prices, 13 BR-04 sửa ngày 2026-11-26): SALES_MANAGER và SYSTEM_ADMIN đủ
// quyền, SALES_STAFF VIEW_PAGE + READ. Duyệt giá báo giá (`sales-quote-price-approvals:APPROVE`, 14 BR-10): SALES_MANAGER
// và SYSTEM_ADMIN — mock admin là System Admin.
const STANDARD_PRICE_ALL = Object.values(STANDARD_PRICE_PERMISSIONS);
const WH_WORK = [
  ...GR_WORK,
  // V20270131000800: nhân viên kho đọc Đơn sản xuất của kho mình để tự lập và đếm phiếu nhập
  PRODUCTION_ORDER_PERMISSIONS.read,
  ...FULFILLMENT_READ,
  ...FLOOR_WORK,
  ...INVENTORY_FLOOR,
  ...CYCLE_COUNT_COUNTER,
  ...OVERVIEW_ALL,
  WAREHOUSE_READ,
  WAREHOUSE_LOCATION_PERMISSIONS.read,
  // Seed V20260928006000: WAREHOUSE_STAFF xem trang danh mục kho + bản đồ (VIEW_PAGE, READ), không sửa
  WAREHOUSE_PERMISSIONS.viewPage,
  WAREHOUSE_LOCATION_PERMISSIONS.viewPage,
  ...ITEM_READ,
  ...VEHICLE_TYPE_READ,
  ...VEHICLE_READ,
  ...DRIVER_READ,
  ...STOCK_PACKAGE_STAFF,
  // BE PR #544: tổng quan sàn kho cho nhân viên kho / quản lý kho / admin
  ...Object.values(WAREHOUSE_FLOOR_PERMISSIONS),
];

// Seed BE develop (đơn bán, SCRUM-427 / SCRUM-440):
// - V20261013000400: sales-order-credit-holds APPROVE chỉ ACCOUNTANT; Sales/Coordinator chỉ xem.
// - V20261013000400: customer-credit-profiles READ cho ACCOUNTANT / SALES_STAFF / ORDER_COORDINATOR
//   (FE chỉ dùng READ — `GET /orders/credit-position/{customerId}`).
// - V20261010000500: production-orders READ cho SALES_STAFF / ORDER_COORDINATOR (không ACCOUNTANT) —
//   FE chỉ dùng để xem LSX trên trang chi tiết đơn.
const CREDIT_VIEW = [CREDIT_HOLD_PERMISSIONS.viewPage, CREDIT_HOLD_PERMISSIONS.read];
const CREDIT_ALL = Object.values(CREDIT_HOLD_PERMISSIONS);
const CREDIT_PROFILE_READ = CUSTOMER_CREDIT_PROFILE_PERMISSIONS.read;
const PRODUCTION_READ = PRODUCTION_ORDER_PERMISSIONS.read;
// Seed BE (V20261108002200): sales-contracts:READ cho SALES_STAFF / SALES_MANAGER / ACCOUNTANT / SYSTEM_ADMIN — không có
// quản lý kho. Từ BE PR #317 (V20261124000650) lịch giao (`GET /orders/{id}/delivery-batches`, ô chọn đợt ở hộp thoại
// release + panel lịch giao) là `sales-order-delivery-batches:READ`: cấp cho mọi vai có sales-contracts:READ và mọi vai
// release (`sales-order-releases:UPDATE`, quản lý kho) — nên đi cùng CONTRACT_READ ở các vai bên dưới.
const CONTRACT_READ = SALES_CONTRACT_PERMISSIONS.read;
const DELIVERY_SCHEDULE_READ = ORDER_DELIVERY_BATCH_PERMISSIONS.read;
const ORDER_SALES_EXTRA = [
  ...CREDIT_VIEW,
  CREDIT_PROFILE_READ,
  PRODUCTION_READ,
  CONTRACT_READ,
  DELIVERY_SCHEDULE_READ,
];
// Seed BE (PermissionMatrixTest, WF4 ngoại lệ): SALES_STAFF + SYSTEM_ADMIN có hàng đợi yêu cầu huỷ (`sales-order-
// cancellations:READ`) và dời cửa sổ giao (`sales-contracts:UPDATE`, docs 17 BR-28 "chỉ Sale"); `payment-refunds:READ` còn
// cho ACCOUNTANT / SALES_MANAGER (đọc kết quả tất toán sau huỷ).
const CANCELLATION_QUEUE_READ = CANCELLATION_REQUEST_PERMISSIONS.read;
const CONTRACT_UPDATE = SALES_CONTRACT_PERMISSIONS.update;
const REFUND_READ = PAYMENT_REFUND_PERMISSIONS.read;
// HOP-DONG-API §11 (18/12): `sales-order-shipping-warehouses:UPDATE` (chọn kho xuất và giữ hàng) chuyển sang
// PRODUCTION_COORDINATOR + SYSTEM_ADMIN; Sale chỉ còn READ.
const SHIPPING_WAREHOUSE_READ = ORDER_SHIPPING_WAREHOUSE_PERMISSIONS.read;
const SALES_WF4_EXTRA = [
  CANCELLATION_QUEUE_READ,
  CONTRACT_UPDATE,
  REFUND_READ,
  SHIPPING_WAREHOUSE_READ,
];

// Seed BE V20261108002400 + V20261108003000 (thanh toán theo hợp đồng, docs 15): ACCOUNTANT và SYSTEM_ADMIN —
// đợt VIEW_PAGE + READ, phiếu thu và hoàn tiền đủ 4 action (lập / huỷ); SALES_STAFF — đợt và hoàn tiền chỉ
// VIEW_PAGE + READ (gửi thông tin chuyển khoản, nhắc nợ, theo dõi hoàn), không có phiếu thu.
const PAY_INSTALLMENT_READ = [
  PAYMENT_INSTALLMENT_PERMISSIONS.viewPage,
  PAYMENT_INSTALLMENT_PERMISSIONS.read,
];
const PAY_ACCOUNTANT = [
  ...PAY_INSTALLMENT_READ,
  ...Object.values(PAYMENT_RECEIPT_PERMISSIONS),
  ...Object.values(PAYMENT_REFUND_PERMISSIONS),
];
// Seed BE V20261126000100 (`reporting-receivables`, công nợ theo khách): ACCOUNTANT đủ 3 action, SALES_STAFF VIEW_PAGE +
// READ (không EXPORT: xuất là mang công nợ của mọi khách ra ngoài); SYSTEM_ADMIN giữ mọi quyền.
const RECEIVABLES_ALL = Object.values(RECEIVABLES_REPORT_PERMISSIONS);
// Seed BE V20270103000100 (giao dịch ngân hàng SePay): ACCOUNTANT và SYSTEM_ADMIN đủ VIEW_PAGE + READ + UPDATE.
const BANK_TRANSACTION_ALL = Object.values(BANK_TRANSACTION_PERMISSIONS);
// Màn tài chính (`reporting-finance`, duyệt 05/12): ACCOUNTANT và SYSTEM_ADMIN VIEW_PAGE + READ; SALES_MANAGER được cấp
// thêm ở V20270325000400 (seed role QLKD); SALES_STAFF không có.
const REPORTING_FINANCE_ALL = Object.values(REPORTING_FINANCE_PERMISSIONS);
const PAY_ACCOUNTANT_ALL = [
  ...PAY_ACCOUNTANT,
  ...RECEIVABLES_ALL,
  ...REPORTING_FINANCE_ALL,
  ...BANK_TRANSACTION_ALL,
];

// Seed BE V20261120000300 (hoá đơn điện tử, docs 21): ACCOUNTANT và SYSTEM_ADMIN đủ 6 action `einvoices`;
// cấu hình: ACCOUNTANT chỉ READ, SYSTEM_ADMIN READ + UPDATE; SALES_MANAGER chỉ VIEW_PAGE + READ hoá đơn.
const EINVOICE_ALL = Object.values(EINVOICE_PERMISSIONS);
const EINVOICE_SETTINGS_ALL = Object.values(EINVOICE_SETTINGS_PERMISSIONS);

// Seed BE V20261124000300 (chat, docs 16): chat-conversations đủ action cho SALES_STAFF / SALES_MANAGER / SYSTEM_ADMIN,
// chat-canned-responses cho cả ba; chat-supervision (giao hội thoại chưa ai nhận, xử lý hội thoại đã chuyển cấp) chỉ
// SALES_MANAGER / SYSTEM_ADMIN.
const CHAT_ALL = Object.values(CHAT_PERMISSIONS);
// CHAT-HOP-DONG §2.4 (V20270210000300): internal questions to a named colleague — SALES_STAFF, SALES_MANAGER,
// SYSTEM_ADMIN, ACCOUNTANT, WAREHOUSE_MANAGER, PRODUCTION_COORDINATOR. The person asked must hold UPDATE; holding it
// never lets anyone read a conversation (16 BR-16).
const CHAT_INTERNAL_REQUESTS = Object.values(CHAT_INTERNAL_REQUEST_PERMISSIONS);

// Yêu cầu báo giá theo dự án — baseline BE V20261111000000: SALES_STAFF, SALES_MANAGER, SYSTEM_ADMIN đều VIEW_PAGE + READ +
// UPDATE; V20270130000100 (§3.5) thu UPDATE của SALES_MANAGER (Sale đóng yêu cầu, quản lý chỉ đọc). CREATE là của khách
// (storefront). Sale và Quản lý kinh doanh nhận theo seed (mock-role-seed-grants); nhóm này chỉ còn cho System Admin.
const DESIGN_QUOTE_REQUEST_ALL = Object.values(DESIGN_QUOTE_REQUEST_PERMISSIONS);

// WF-02 (docs 14 §2; BE PermissionMatrixTest): Sale lập / sửa / gửi / huỷ báo giá và tạo đơn từ báo giá; lập, gửi, ghi
// nhận đã ký hợp đồng (`sales-contracts:CREATE/UPDATE/APPROVE` — SALES_STAFF + SYSTEM_ADMIN). Chấp nhận / yêu cầu sửa
// báo giá (`sales-quotes:APPROVE`) là việc của khách, không cấp cho nhân viên.
const QUOTE_SALES = Object.values(QUOTE_PERMISSIONS).filter(
  (code) => code !== QUOTE_PERMISSIONS.approve,
);
const CONTRACT_SALES = [SALES_CONTRACT_PERMISSIONS.create, SALES_CONTRACT_PERMISSIONS.approve];
// Hồ sơ pháp lý của khách (seed V20261120000100): SALES_STAFF, SALES_MANAGER, ACCOUNTANT, SYSTEM_ADMIN đều READ + UPDATE;
// V20270130000100 (HOP-DONG-API-1 §B2) thu UPDATE của ACCOUNTANT — Kế toán chỉ còn READ.
const LEGAL_PROFILE_ALL = Object.values(CUSTOMER_LEGAL_PROFILE_PERMISSIONS);
// V20270130000100 (§B2, QUYET-DINH F1/F5): Sale được đọc hoá đơn (BE lọc theo khách phụ trách) và gửi lại e-mail hoá
// đơn bằng quyền riêng `einvoice-mails:UPDATE`; Kế toán thêm đọc hoá đơn mọi khách, nhật ký gọi nhà cung cấp và gửi lại.
const EINVOICE_SCOPE_ALL = Object.values(EINVOICE_SCOPE_PERMISSIONS);
// V20270130000100 (§B1/§B2): mã mới của System Admin (cũng là Quản lý kho duy nhất ở mock) — thương hiệu & danh mục,
// slug / SEO, phiếu gửi đơn sản xuất (Điều phối SX, Quản lý KD, Quản lý kho, System Admin).
const ROLE_SCREENS_ADMIN = [
  ...Object.values(PRODUCT_TAXONOMY_PERMISSIONS),
  ...Object.values(CATALOG_LISTING_PERMISSIONS),
  ...EINVOICE_SCOPE_ALL,
  PRODUCTION_DISPATCH_PERMISSIONS.read,
];
const SALES_WF02 = [
  ...QUOTE_SALES,
  ...CONTRACT_SALES,
  ...LEGAL_PROFILE_ALL,
  // V20270203000130 (VC-14): Sale xem tham số vận chuyển (bảng giá theo khoảng cách), không sửa
  FREIGHT_BUDGET_SETTING_PERMISSIONS.read,
];
// V20270203000130 (HOP-DONG-API §2.1): SYSTEM_ADMIN giữ đủ mã công tắc ghép đơn (VC-13); BE #569 bỏ các mã ngân sách / duyệt
// vượt / lãi lỗ
const FREIGHT_ALL = [
  ...Object.values(FREIGHT_BUDGET_SETTING_PERMISSIONS),
  ...Object.values(CONSOLIDATION_SETTING_PERMISSIONS),
];
// Sale phụ trách khách (hợp đồng sales-owner §Permissions): Sale xem người phụ trách, lập / huỷ lịch thay của mình, xử lý
// lead được giao; quản lý (mock: System Admin) thêm đổi người phụ trách, bảng tải, quyết yêu cầu đổi Sale
const SALES_OWNER_STAFF = [
  SALES_OWNER_PERMISSIONS.read,
  ...Object.values(STAFF_COVER_PERMISSIONS),
  ...Object.values(SALES_LEAD_PERMISSIONS),
];
const SALES_OWNER_ALL = [
  ...SALES_OWNER_STAFF,
  SALES_OWNER_PERMISSIONS.update,
  SALES_WORKLOAD_PERMISSIONS.read,
  ...Object.values(OWNER_CHANGE_REQUEST_PERMISSIONS),
];

/** Explicit demo session responses keyed by existing staff IDs, never computed from roles. */
export const MOCK_USER_GRANTS: Record<string, readonly PermissionCode[]> = {
  "USER-ADMIN-01": [
    ...CHAT_INTERNAL_REQUESTS,
    ...Object.values(CONTRACT_ESIGN_PERMISSIONS),
    ...Object.values(SUPPLIER_PERMISSIONS),
    ...Object.values(PO_PERMISSIONS),
    ...Object.values(ORDER_PERMISSIONS),
    ...CREDIT_ALL,
    CREDIT_PROFILE_READ,
    PRODUCTION_READ,
    // BE: SYSTEM_ADMIN giữ mọi quyền — gửi đơn sản xuất nháp và duyệt lượt thiết kế (hàng việc kho & sản xuất của
    // trang chủ, `?view=operations`)
    PRODUCTION_ORDER_PERMISSIONS.update,
    // BE-API L5: lịch sản xuất và "Cần lập đơn sản xuất" (`production-schedule:READ`) — SYSTEM_ADMIN giữ mọi quyền
    ...Object.values(PRODUCTION_SCHEDULE_PERMISSIONS),
    DESIGN_PERMISSIONS.approve,
    CONTRACT_READ,
    DELIVERY_SCHEDULE_READ,
    ...SALES_WF4_EXTRA,
    ...Object.values(REPORTING_PERMISSIONS),
    ...Object.values(WAREHOUSE_FLOOR_PERMISSIONS),
    ...Object.values(PRODUCT_PERMISSIONS),
    ...PRODUCT_STRUCTURE,
    // BE `CustomizationTemplateController`: SALES_MANAGER và SYSTEM_ADMIN (mock admin là System Admin); không có
    // SALES_STAFF (chủ dự án xác nhận) và ECOMMERCE_ADMIN không được ghi nhận là có.
    ...Object.values(CUSTOMIZATION_TEMPLATE_PERMISSIONS),
    ...Object.values(IDENTITY_PERMISSIONS),
    ...Object.values(GR),
    ...Object.values(QC),
    ...FULFILLMENT_READ,
    ...MANAGER_WORK,
    ...Object.values(OUTCOME),
    ...INVENTORY_ALL,
    ...CYCLE_COUNT_ALL,
    ...OVERVIEW_ALL,
    // Seed V20260903000100 / V20260928006000: WAREHOUSE_MANAGER đủ quyền danh mục kho và bản đồ kho
    ...Object.values(WAREHOUSE_PERMISSIONS),
    ...Object.values(WAREHOUSE_LOCATION_PERMISSIONS),
    ...SHIP,
    ...ITEM_ALL,
    CUSTOMER_LOOKUP,
    ...STOCK_PACKAGE_ALL,
    ...PAY_ACCOUNTANT_ALL,
    ...EINVOICE_ALL,
    ...EINVOICE_SETTINGS_ALL,
    ...CHAT_ALL,
    ...SALES_WF02,
    ...STANDARD_PRICE_ALL,
    QUOTE_PRICE_APPROVAL_PERMISSIONS.approve,
    ...SALES_OWNER_ALL,
    ...ROLE_SCREENS_ADMIN,
    // Seed V20261216000050: SYSTEM_ADMIN / WAREHOUSE_MANAGER xác nhận phiếu nhập hàng hoàn có thùng mở / hàng lẻ (Q-18)
    RETURN_RECEIPT_APPROVAL_PERMISSIONS.approve,
    // V20270203000130 (HOP-DONG-API §2.1): SYSTEM_ADMIN giữ mã công tắc ghép đơn (VC-13)
    ...FREIGHT_ALL,
    ...DESIGN_QUOTE_REQUEST_ALL,
    // V20270422000610: kho mẫu của studio
    ...Object.values(DESIGN_LIBRARY_PERMISSIONS),
  ],
  "USER-PROC-01": [
    SUPPLIER_PERMISSIONS.viewPage,
    SUPPLIER_PERMISSIONS.read,
    SUPPLIER_PERMISSIONS.create,
    SUPPLIER_PERMISSIONS.update,
    SUPPLIER_PERMISSIONS.export,
    PO_PERMISSIONS.viewPage,
    PO_PERMISSIONS.read,
    PO_PERMISSIONS.create,
    PO_PERMISSIONS.update,
    PO_PERMISSIONS.export,
    ...GR_WORK,
    QC.viewPage,
    QC.read,
    WAREHOUSE_READ,
    ...ITEM_READ,
  ],
  // INVENTORY_PLANNER (seed V20261010000500): tạo / sửa / gửi duyệt / huỷ, KHÔNG duyệt
  "USER-PLAN-01": [
    ...INVENTORY_FLOOR,
    ...STOCK_READ,
    WAREHOUSE_READ,
    ...ITEM_ALL,
    ...STOCK_PACKAGE_READ,
  ],
  // Existing USER-ADMIN-01 is also the only Warehouse Manager; WH users are staff.
  "USER-WH-01": [...WH_WORK, ...SHIP],
  "USER-WH-02": [...WH_WORK, ...SHIP],
  "USER-WH-03": [...WH_WORK, ...SHIP],
  "USER-WH-04": [...WH_WORK, ...SHIP],
  "USER-QC-01": [
    GR.viewPage,
    GR.read,
    QC.viewPage,
    QC.read,
    QC.approve,
    ...STOCK_READ,
    ...STOCK_PACKAGE_READ,
    // QC_STAFF: đọc task / artifact (BE đã bỏ bước kiểm tra thiết kế lúc đóng gói)
    PICK.read,
    PACK.read,
  ],
  // ACCOUNTANT: xem danh sách / chi tiết đơn (BE PR #148 "ACCREAD"); KHÔNG có hàng chờ yêu cầu huỷ
  "USER-ACC-01": [
    ...CHAT_INTERNAL_REQUESTS,
    SUPPLIER_PERMISSIONS.viewPage,
    SUPPLIER_PERMISSIONS.read,
    ORDER_PERMISSIONS.viewPage,
    ORDER_PERMISSIONS.read,
    // SCRUM-427: duyệt / từ chối vượt hạn mức công nợ
    ...CREDIT_ALL,
    CREDIT_PROFILE_READ,
    CUSTOMER_LEGAL_PROFILE_PERMISSIONS.read,
    ...PAY_ACCOUNTANT_ALL,
    CONTRACT_READ,
    DELIVERY_SCHEDULE_READ,
    REFUND_READ,
    ...EINVOICE_ALL,
    ...EINVOICE_SCOPE_ALL,
    EINVOICE_SETTINGS_PERMISSIONS.read,
    // BE V20261209000200 (docs 20 §3): Kế toán xem phiếu điều chỉnh tồn — chỉ đọc, không lập / duyệt
    INVENTORY_PERMISSIONS.adjustmentViewPage,
    INVENTORY_PERMISSIONS.adjustmentRead,
    // Owner 2026-11-23 (WF-05 giấy tờ #3): Kế toán xem và in phiếu nhập kho 01-VT của phiếu hàng hoàn — chỉ đọc; mọi
    // thao tác sửa phiếu cần UPDATE nên không hiện
    GOODS_RECEIPT_PERMISSIONS.viewPage,
    GOODS_RECEIPT_PERMISSIONS.read,
    // V20270420000400, V20270420002410 (đợt báo giá theo giá vốn): Kế toán nhập giá vốn; xem chính sách biên, bộ khuôn,
    // yêu cầu giá vốn, báo cáo biên, lịch sử khách kèm biên
    ...Object.values(COST_SHEET_PERMISSIONS),
    MARGIN_POLICY_PERMISSIONS.viewPage,
    MARGIN_POLICY_PERMISSIONS.read,
    // Bảng giá khuôn (23/12): Kế toán chỉ xem
    PLATE_PRICE_PERMISSIONS.viewPage,
    PLATE_PRICE_PERMISSIONS.read,
    PLATE_SET_PERMISSIONS.viewPage,
    PLATE_SET_PERMISSIONS.read,
    // HOP-DONG-API §11: Kế toán xem yêu cầu xin giá và thông số tính giá
    PRICING_REQUEST_PERMISSIONS.viewPage,
    PRICING_REQUEST_PERMISSIONS.read,
    PRICING_ROUTE_PERMISSIONS.viewPage,
    PRICING_ROUTE_PERMISSIONS.read,
    ...Object.values(MARGIN_REPORT_PERMISSIONS),
    ...Object.values(CUSTOMER_HISTORY_PERMISSIONS),
    // V20270421006100 / 006200 (HOP-DONG-API-L6 §D, §E): Kế toán nhập phí giao lại và phụ phí đổi địa chỉ
    ...Object.values(REDELIVERY_FEE_PERMISSIONS),
    ...Object.values(ADDRESS_CHANGE_FEE_PERMISSIONS),
    // V20270421009800 (chủ dự án 21/12/2026): Kế toán giữ thuế suất GTGT theo kỳ
    ...Object.values(TAX_RATE_PERIOD_PERMISSIONS),
  ],
  // ECOMMERCE_ADMIN: mọi việc trên sản phẩm (xuất bản, ngừng xuất bản, ngừng kinh doanh — `product-lifecycle` đã bị
  // BE xoá, V20270314000100)
  "USER-ECAD-01": [
    ...Object.values(PRODUCT_PERMISSIONS),
    ...PRODUCT_STRUCTURE,
    // V20270130000100 (HOP-DONG-API-1 §B2, QUYET-DINH F3): mọi vai trò giữ `product-products:CREATE/UPDATE` trừ Sale
    // nhận `product-taxonomy:CREATE/UPDATE` và `catalog-listings:UPDATE`
    ...Object.values(PRODUCT_TAXONOMY_PERMISSIONS),
    ...Object.values(CATALOG_LISTING_PERMISSIONS),
    ...Object.values(SUPPLIER_PERMISSIONS),
    CUSTOMER_LOOKUP,
  ],
  // Vòng kiểm 3 (S1, P1): Sale, Quản lý kinh doanh và Điều phối sản xuất nhận đúng quyền của vai trò trong seed BE (chép từ
  // identity.role_permission sau mọi migration) — mock không cấp thiếu hay thừa so với BE.
  "USER-SALE-01": BE_ROLE_SEED_GRANTS.SALES_STAFF,
  "USER-SALE-02": BE_ROLE_SEED_GRANTS.SALES_STAFF,
  "USER-SALE-03": BE_ROLE_SEED_GRANTS.SALES_STAFF,
  "USER-SM-01": BE_ROLE_SEED_GRANTS.SALES_MANAGER,
  "USER-PC-01": BE_ROLE_SEED_GRANTS.PRODUCTION_COORDINATOR,
  // Seed BE: SALES_STAFF có sales-order-cancellations:UPDATE (huỷ đơn, đóng phần còn lại) và sales-order-holds:UPDATE
  // (giữ / gỡ giữ); ghi giao thất bại ở cấp đơn là fulfillment-delivery-outcomes:APPROVE
  // Order Coordinator + Warehouse Staff → thêm quyền kho xuất của WAREHOUSE_STAFF
  "USER-COORD-01": [
    ...Object.values(ORDER_PERMISSIONS).filter(
      (code) =>
        code !== ORDER_PERMISSIONS.partialShipment &&
        code !== ORDER_PERMISSIONS.hold &&
        code !== ORDER_PERMISSIONS.lostShipmentClosure,
    ),
    ...ORDER_SALES_EXTRA,
    ...FULFILLMENT_READ,
    ...COORDINATOR_WORK,
    ...FLOOR_WORK,
    ...INVENTORY_FLOOR,
    ...OVERVIEW_ALL,
    WAREHOUSE_READ,
    ...SHIP,
    ...ITEM_READ,
  ],
};

/**
 * Như migration BE V20270203000130 (HOP-DONG-API §2.1): ai lập / sửa kế hoạch xếp xe thì đọc được công tắc ghép đơn — chọn
 * theo quyền, không theo tên vai trò. (BE #569 bỏ mã đọc yêu cầu duyệt vượt ngân sách của người đặt xe.)
 */
const FREIGHT_JOIN_GRANTS: readonly (readonly [readonly string[], PermissionCode])[] = [
  [
    [LOAD_PLAN_PERMISSIONS.create, LOAD_PLAN_PERMISSIONS.update],
    CONSOLIDATION_SETTING_PERMISSIONS.read,
  ],
];

/**
 * Như migration BE V20270201000400 (kltn-docs 18 BR-13): ai nhập được địa chỉ ở đâu đó có gợi ý (sổ địa chỉ, đổi địa chỉ
 * giao, điểm lấy hàng của bên vận chuyển) thì được gọi gợi ý địa chỉ — suy ra, không liệt kê tay theo tài khoản.
 */
const ADDRESS_ENTRY_GRANTS: readonly string[] = [
  CUSTOMER_ADDRESS_PERMISSIONS.create,
  CUSTOMER_ADDRESS_PERMISSIONS.update,
  ORDER_PERMISSIONS.shippingAddress,
];

/**
 * Trợ lý AI, như seed BE: `assistant-conversations` VIEW_PAGE / READ / CREATE cho WAREHOUSE_MANAGER, SALES_STAFF,
 * ACCOUNTANT, SYSTEM_ADMIN (V20270120000200) và WAREHOUSE_STAFF (V20270120000500); `assistant-feedback:READ` và
 * `assistant-usage:READ` cho SYSTEM_ADMIN (V20270120001300). Mock admin là System Admin + Warehouse Manager.
 */
const ASSISTANT_CHAT = [
  ASSISTANT_PERMISSIONS.conversationsViewPage,
  ASSISTANT_PERMISSIONS.conversationsRead,
  ASSISTANT_PERMISSIONS.conversationsCreate,
];
const ASSISTANT_GRANTS: Readonly<Record<string, readonly PermissionCode[]>> = {
  "USER-ADMIN-01": [
    ...ASSISTANT_CHAT,
    ASSISTANT_PERMISSIONS.feedbackRead,
    ASSISTANT_PERMISSIONS.usageRead,
  ],
  "USER-WH-01": ASSISTANT_CHAT,
  "USER-WH-02": ASSISTANT_CHAT,
  "USER-WH-03": ASSISTANT_CHAT,
  "USER-WH-04": ASSISTANT_CHAT,
  "USER-ACC-01": ASSISTANT_CHAT,
  "USER-SALE-01": ASSISTANT_CHAT,
  "USER-SALE-02": ASSISTANT_CHAT,
  "USER-SALE-03": ASSISTANT_CHAT,
};

const ADMIN_USER_ID = "USER-ADMIN-01";
/** Mã seed BE vẫn cấp nhưng không còn bảo vệ endpoint nào FE gọi (ghi thay bằng resource riêng, BE PR #148) — không cấp. */
const FE_RETIRED: readonly string[] = [
  "fulfillment-pick-lists:UPDATE",
  "fulfillment-packages:CREATE",
  "fulfillment-shipments:CREATE",
  "fulfillment-shipments:UPDATE",
];

/** Tập mã quyền của một tài khoản demo (rỗng khi không biết userId). */
export function mockGrantsOf(userId: string): ReadonlySet<PermissionCode> {
  const grants = new Set<PermissionCode>(MOCK_USER_GRANTS[userId] ?? []);
  if ([...grants].some((code) => ADDRESS_ENTRY_GRANTS.includes(code))) {
    grants.add(ADDRESS_SUGGESTION_PERMISSIONS.read);
  }
  for (const [holders, granted] of FREIGHT_JOIN_GRANTS)
    if ([...grants].some((code) => holders.includes(code))) grants.add(granted);
  for (const code of ASSISTANT_GRANTS[userId] ?? []) grants.add(code);
  // Quản trị demo giữ thêm mọi quyền SYSTEM_ADMIN của seed BE (trang trên menu của quản trị đều mở được như ở BE)
  if (userId === ADMIN_USER_ID)
    for (const code of SYSTEM_ADMIN_SEED_GRANTS) if (!FE_RETIRED.includes(code)) grants.add(code);
  return grants;
}
