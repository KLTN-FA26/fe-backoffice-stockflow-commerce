"use client";

import {
  Activity,
  ArrowLeftRight,
  BadgeDollarSign,
  Ban,
  Banknote,
  BookCheck,
  Boxes,
  Building2,
  CalendarCheck,
  CalendarClock,
  Camera,
  ChartColumn,
  ClipboardCheck,
  ClipboardList,
  CupSoda,
  Factory,
  FileInput,
  FileSignature,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  FolderTree,
  Gauge,
  HandCoins,
  History as HistoryIcon,
  IdCard,
  Landmark,
  Layers,
  LayoutDashboard,
  ListChecks,
  Map as MapIcon,
  MapPin,
  MessageCircleQuestion,
  MessageSquareText,
  MessagesSquare,
  Package,
  PackageMinus,
  PackageOpen,
  PackagePlus,
  PackageX,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Percent,
  Printer,
  ReceiptText,
  ScanBarcode,
  Settings,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Stamp,
  TableProperties,
  ScanSearch,
  Shapes,
  Tags,
  ThumbsDown,
  Truck,
  TruckElectric,
  Undo2,
  UserCog,
  UserPlus,
  UserRoundCheck,
  UserRoundSearch,
  UsersRound,
  Warehouse as WarehouseIcon,
  Waypoints,
  Route,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

import {
  ADMIN_ROUTES,
  ATTRIBUTE_PERMISSIONS,
  BRAND,
  CANCELLATION_REQUEST_LABELS,
  CANCELLATION_REQUEST_PERMISSIONS,
  CARTON_LIST_LABELS,
  CHAT_INTERNAL_REQUEST_PERMISSIONS,
  CHAT_PERMISSIONS,
  CREDIT_HOLD_PERMISSIONS,
  CUSTOMER_PERMISSIONS,
  CUSTOMER_SKU_PAGE_LABELS,
  COST_SHEET_PERMISSIONS,
  MARGIN_POLICY_PERMISSIONS,
  MARGIN_REPORT_PERMISSIONS,
  PLATE_PRICE_PERMISSIONS,
  PLATE_SET_PERMISSIONS,
  PRICING_REQUEST_PERMISSIONS,
  PRICING_ROUTE_PERMISSIONS,
  DELIVERY_FAILURE_LABELS,
  DESIGN_LIBRARY_LABELS,
  DESIGN_LIBRARY_PERMISSIONS,
  DESIGN_PERMISSIONS,
  DESIGN_QUOTE_REQUEST_LABELS,
  DESIGN_QUOTE_REQUEST_PERMISSIONS,
  DESIGN_SALES_REVIEW_LABELS,
  DESIGN_SALES_REVIEW_PERMISSIONS,
  DRIVER_PERMISSIONS,
  GOODS_RECEIPT_PERMISSIONS,
  IDENTITY_PERMISSIONS,
  INVENTORY_ITEM_PERMISSIONS,
  INVENTORY_PERMISSIONS,
  LIBRARY_SAMPLE_LABELS,
  LOAD_ESTIMATE_PERMISSIONS,
  LOAD_PLAN_PERMISSIONS,
  LOAD_PLAN_PRINT_LABELS,
  NAV_GROUP_LABELS,
  ORDER_PERMISSIONS,
  PRINT_METHOD_LABELS,
  PRINT_METHOD_PERMISSIONS,
  PRINT_HISTORY_LABELS,
  PRINT_MATERIAL_PAGE_LABELS,
  PRINT_RULES_LABELS,
  PRINT_TYPE_LABELS,
  PRODUCT_PERMISSIONS,
  PRODUCTION_LABELS,
  PRODUCTION_ORDER_PERMISSIONS,
  PRODUCTION_SCHEDULE_PERMISSIONS,
  QUOTE_PERMISSIONS,
  REDELIVERY_REFUND_LABELS,
  REDELIVERY_FEE_PERMISSIONS,
  ADDRESS_CHANGE_FEE_PERMISSIONS,
  SAMPLE_QUEUE_LABELS,
  SHIPMENT_PERMISSIONS,
  SHORTFALL_LABELS,
  STANDARD_PRICE_UI_LABELS,
  STOCK_PACKAGE_PERMISSIONS,
  TAX_RATE_PERIOD_PERMISSIONS,
  TEXT_TEMPLATE_LABELS,
  TRIAL_LABELS,
  UI_LABELS,
  VEHICLE_PERMISSIONS,
  VEHICLE_TYPE_PERMISSIONS,
  WAREHOUSE_CAPACITY_PERMISSIONS,
  WAREHOUSE_PERMISSIONS,
  WORKSHOP_LABELS,
  WORKSHOP_PERMISSIONS,
} from "@/constants";
import { ASSISTANT_PERMISSIONS, ASSISTANT_ROUTES } from "@/constants/assistant";
import {
  BANK_TRANSACTION_LABELS,
  BANK_TRANSACTION_PERMISSIONS,
  BANK_TRANSACTION_ROUTES,
} from "@/constants/bank-transaction";
import { CONTRACT_ESIGN_LABELS, CONTRACT_ESIGN_PATHS } from "@/constants/contract-esign";
import {
  CREDIT_REQUEST_LABELS,
  CREDIT_REQUEST_PERMISSIONS,
  CREDIT_REQUEST_ROUTES,
} from "@/constants/credit-request";
import {
  EINVOICE_PERMISSIONS,
  EINVOICE_ROUTES,
  EINVOICE_SETTINGS_PERMISSIONS,
} from "@/constants/einvoice";
import { INVENTORY_LABELS, INVENTORY_ROUTES } from "@/constants/inventory";
import { ASSISTANT_ADMIN_NAV_LABELS } from "@/constants/labels-assistant-admin";
import { ASSISTANT_NAV_LABELS } from "@/constants/labels-assistant-lists";
import { COSTING_LABELS } from "@/constants/labels-cost-pricing";
import { EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { NAV_ITEM_LABELS, SHELL_TOGGLE_LABELS } from "@/constants/labels-nav";
import { PAYMENT_LABELS, RECEIVABLES_LABELS } from "@/constants/labels-payment";
import { PRICING_REQUEST_FORM_LABELS } from "@/constants/labels-pricing-request-form";
import { PRINT_CONFIG_PAGE_LABELS } from "@/constants/labels-print-config";
import { RETURN_LABELS, RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { SALES_OWNER_LABELS } from "@/constants/labels-sales-owner";
import {
  PAYMENT_INSTALLMENT_PERMISSIONS,
  PAYMENT_RECEIPT_PERMISSIONS,
  PAYMENT_REFUND_PERMISSIONS,
  PAYMENT_ROUTES,
  RECEIVABLES_REPORT_PERMISSIONS,
} from "@/constants/payment";
import {
  BANK_LEDGER_PERMISSIONS,
  CONSOLIDATION_SETTING_PERMISSIONS,
  EINVOICE_SCOPE_PERMISSIONS,
  REPORTING_FINANCE_PERMISSIONS,
  LOT_TRACE_PERMISSIONS,
  PAYMENT_SCHEDULE_PERMISSIONS,
  PRODUCT_TAXONOMY_PERMISSIONS,
  SALES_CONTRACT_PERMISSIONS,
  STOCK_SUMMARY_PERMISSIONS,
  VARIANT_PERMISSIONS,
} from "@/constants/permissions";
import { QUARANTINE_LABELS } from "@/constants/quarantine";
import { RETURN_ROUTES, RMA_PERMISSIONS, RMA_RESOLUTION_PERMISSIONS } from "@/constants/returns";
import { PRINT_CONFIG_SEGMENT, VARIANTS_SEGMENT } from "@/constants/routes";
import {
  OWNER_CHANGE_REQUEST_PERMISSIONS,
  SALES_LEAD_PERMISSIONS,
  SALES_ROUTES,
  SALES_WORKLOAD_PERMISSIONS,
  STAFF_COVER_PERMISSIONS,
} from "@/constants/sales-owner";

import { usePermissionChecker } from "@/lib/auth/components/Can";
import { useAppStore } from "@/lib/store/use-app-store";
import { useBreadcrumbLabelStore } from "@/lib/store/use-breadcrumb-labels";
import { hrefOfLastList, useLastListStore } from "@/lib/store/use-last-list";

import { useStaffChatBadge } from "@/features/chat";
import { NotificationBell } from "@/features/notification";
import { warehouseBreadcrumbTail } from "@/features/warehouse-map/components/workspace/WarehouseCrumb";
import { WarehouseNavPanel } from "@/features/warehouse-map/components/workspace/WarehouseNavPanel";
import { WarehouseSwitcher } from "@/features/warehouse-map/components/workspace/WarehouseSwitcher";
import { WORKSPACE_PERMISSIONS } from "@/features/warehouse-map/components/workspace/workspace-pages";
import { useWorkspaceEntry } from "@/features/warehouse-map/components/workspace/WorkspaceEntry";

import { notificationItemAction } from "@/components/backoffice/notification-item-action";
import { HEADER_ACTIONS_ID } from "@/components/shared/HeaderActions";
import { Logo } from "@/components/shared/Logo";
import { NestedTabsProvider } from "@/components/shared/nested-tabs";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { sectionTabsFor } from "./nav-sections";
import { PageReloadButton } from "./PageReloadButton";
import { QuickPageSearch } from "./QuickPageSearch";
import { SectionTabs } from "./SectionTabs";
import { SidebarFooterBar } from "./SidebarFooterBar";
import { SidebarNav } from "./SidebarNav";
import { hasOwnMenu, resolveProfileNav, useWorkProfile, workProfilesFor } from "./work-profiles";
import { useAssistantUi } from "@/providers/assistant-ui";

import type { NavSection } from "./nav-sections";
import type { WorkProfileChoice, WorkProfileKey } from "./work-profiles";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { LucideIcon } from "lucide-react";
import type { ComponentType } from "react";

/* -------------------------------------------------------------------------- */
/*  Sidebar nav config                                                       */
/* -------------------------------------------------------------------------- */

export interface NavItem {
  /**
   * Id ổn định của mục trong danh mục (HOP-DONG-API-1 §E1) — hồ sơ công việc xếp nhóm, đổi nhãn và ẩn mục theo id
   * (href không duy nhất: "Đơn hàng" có hai bản). Không đổi id đã phát hành.
   */
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  /** Mã quyền BE cần có để thấy menu (đọc từ /identity/me/permissions). Không khai báo = luôn hiện. */
  permission?: PermissionCode;
  /** Thấy menu khi có ít nhất một mã trong danh sách (màn mở bằng nhiều quyền khác nhau). */
  anyPermission?: readonly PermissionCode[];
  /**
   * Thấy menu khi có ĐỦ mọi mã này (thêm vào `permission`): cổng trang đòi nhiều mã — thiếu một mã thì mục dẫn tới trang
   * "không có quyền", nên ẩn luôn (SOAT-BO1 Q2 / BO1-7).
   */
  allPermissions?: readonly PermissionCode[];
  /**
   * Ẩn mục khi người dùng CÓ mã này — mục được đặt ở nhóm khác cho họ (vd "Đơn hàng" của Sale nằm ở "Bán hàng", L-6),
   * để một trang không hiện hai lần trong menu và nhóm đang mở luôn là nhóm của vai trò.
   */
  unlessPermission?: PermissionCode;
  /** Breadcrumb riêng cho các đoạn URL sau `href` (vd `[kho ⇅] / Bản đồ kho`) thay cách đọc id mặc định. */
  breadcrumbTail?: (
    rest: readonly string[],
    labelFor: (id: string) => string | undefined,
  ) => BreadcrumbItem[];
  /** Route anh em chia chung mục menu này (vd tab "Dự án"): sáng menu và breadcrumb theo mục. */
  matchPrefixes?: readonly string[];
  /** Mục của trợ lý AI: chỉ hiện khi bật cờ `ASSISTANT_UI` (kế hoạch v2 §3 "Cờ tính năng"). Không khai báo = như cũ. */
  assistantOnly?: boolean;
  /**
   * Set by the work profile, never in the catalogue: pages of one section share a sidebar row and a tab strip
   * (`nav-sections.ts`).
   */
  section?: NavSection;
}

export interface NavGroup {
  /** Tên item cha trong sidebar. */
  title: string;
  icon: LucideIcon;
  items: NavItem[];
  /** Màn con riêng thay danh sách item mặc định (vd tab "Kho": chọn kho → trang của kho). */
  panel?: ComponentType;
  /** Phần tên ở dòng tiêu đề màn con, cạnh nút quay lại (vd tab "Kho": ô đổi kho). Vắng → `title` nằm trong nút quay lại. */
  panelTitle?: ComponentType;
  /** Bấm item cha thì đi thẳng tới trang này (thay vì chỉ mở màn con). */
  href?: string;
}

export const NAV_GROUPS: NavGroup[] = [
  // Thứ tự theo luồng end-to-end của docs 00 §4: sản phẩm → khách → thiết kế → bán → đơn → sản xuất → nhập → kho → giao → thu tiền
  {
    title: NAV_GROUP_LABELS.overview,
    icon: LayoutDashboard,
    items: [
      // Trang chủ back-office = danh sách việc cần làm của người đăng nhập (§E2) — nhãn "Việc của bạn"
      { id: "home", label: NAV_ITEM_LABELS.home, href: ADMIN_ROUTES.home, icon: LayoutDashboard },
    ],
  },
  {
    // Dữ liệu sản phẩm (docs 01)
    title: NAV_GROUP_LABELS.product,
    icon: Package,
    items: [
      {
        id: "taxonomy",
        label: "Thương hiệu",
        href: ADMIN_ROUTES.taxonomy.list,
        icon: FolderTree,
        // Trang đọc bằng product-products; tạo / sửa thương hiệu là `product-taxonomy:*` (BE
        // ProductTaxonomyController, §B1) — người chỉ xem (Sale) không cần mục này. BE kiểm lại từng lệnh.
        permission: PRODUCT_PERMISSIONS.viewPage,
        anyPermission: [PRODUCT_TAXONOMY_PERMISSIONS.create, PRODUCT_TAXONOMY_PERMISSIONS.update],
      },
      {
        id: "attributes",
        label: "Từ điển thuộc tính",
        href: ADMIN_ROUTES.attributes,
        icon: Palette,
        permission: ATTRIBUTE_PERMISSIONS.viewPage,
      },
      {
        id: "products",
        label: "Sản phẩm & SKU",
        href: ADMIN_ROUTES.products.list,
        icon: Package,
        permission: PRODUCT_PERMISSIONS.viewPage,
      },
      {
        // Quy cách của mọi sản phẩm (plan 2026-12-02 §5.2.1); BE `GET /variants` cần product-variants:READ.
        id: "variants",
        label: "Quy cách",
        href: ADMIN_ROUTES.variants,
        icon: Boxes,
        permission: VARIANT_PERMISSIONS.read,
      },
      {
        // SKU riêng của khách (docs 01 §4.8, chốt lại 2026-12-28); BE `GET /customer-skus/listing`
        id: "customer-skus",
        label: CUSTOMER_SKU_PAGE_LABELS.navLabel,
        href: ADMIN_ROUTES.customerSkus.list,
        icon: CupSoda,
        permission: VARIANT_PERMISSIONS.read,
      },
      {
        // Cấu hình in (FE-02 §B1): cách in và luật in của từng loại sản phẩm — khách chọn khi thiết kế
        id: "print-methods",
        label: PRINT_METHOD_LABELS.navLabel,
        href: ADMIN_ROUTES.printMethods.list,
        icon: Printer,
        // `product-print-methods:VIEW_PAGE` (Sale, Quản lý KD, Điều phối, Quản trị)
        permission: PRINT_METHOD_PERMISSIONS.viewPage,
      },
      {
        // Loại sản phẩm in + mẫu chưa có loại (FE-02 §B2): hàng của ma trận cách in
        id: "print-product-types",
        label: PRINT_TYPE_LABELS.navLabel,
        href: ADMIN_ROUTES.printProductTypes,
        icon: Shapes,
        permission: PRINT_METHOD_PERMISSIONS.viewPage,
      },
      {
        // Chất liệu in (chốt 2026-12-20): mã stock:<mã> của file 3D, nền, lưu ý cho khách — dữ liệu, không viết cứng
        id: "print-materials",
        label: PRINT_MATERIAL_PAGE_LABELS.navLabel,
        href: ADMIN_ROUTES.printMaterials,
        icon: Layers,
        permission: PRINT_METHOD_PERMISSIONS.viewPage,
      },
      {
        // Tra quy cách + ngoại lệ theo quy cách (FE-02 §B3, §B5)
        id: "print-rules",
        label: PRINT_RULES_LABELS.navLabel,
        href: ADMIN_ROUTES.printRules,
        icon: ScanSearch,
        permission: PRINT_METHOD_PERMISSIONS.viewPage,
      },
      {
        // Lịch sử cấu hình in (FE-02 §B4): ai sửa, lúc nào, trước / sau, lý do
        id: "print-history",
        label: PRINT_HISTORY_LABELS.navLabel,
        href: ADMIN_ROUTES.printHistory,
        icon: HistoryIcon,
        permission: PRINT_METHOD_PERMISSIONS.viewPage,
      },
    ],
  },
  {
    // Khách hàng (CRM): khách (18), Sale phụ trách khách, chat (16)
    title: NAV_GROUP_LABELS.crm,
    icon: Building2,
    items: [
      {
        id: "leads",
        label: SALES_OWNER_LABELS.nav.leads,
        href: SALES_ROUTES.leads,
        icon: UserPlus,
        permission: SALES_LEAD_PERMISSIONS.read,
      },
      {
        id: "customers",
        label: "Khách hàng",
        href: ADMIN_ROUTES.customers.list,
        icon: Building2,
        permission: CUSTOMER_PERMISSIONS.viewPage,
      },
      // Sale phụ trách khách (sales-owner): các resource mới không có VIEW_PAGE → gate bằng READ của hợp đồng
      {
        // Chỉ quản lý (`sales-workload:READ`: SALES_MANAGER, SYSTEM_ADMIN)
        id: "assignment",
        label: SALES_OWNER_LABELS.nav.assignment,
        href: SALES_ROUTES.assignment,
        icon: UsersRound,
        permission: SALES_WORKLOAD_PERMISSIONS.read,
      },
      {
        id: "covers",
        label: SALES_OWNER_LABELS.nav.covers,
        href: SALES_ROUTES.covers,
        icon: CalendarClock,
        permission: STAFF_COVER_PERMISSIONS.read,
      },
      {
        id: "owner-change-requests",
        label: SALES_OWNER_LABELS.nav.requests,
        href: SALES_ROUTES.ownerChangeRequests,
        icon: UserRoundSearch,
        permission: OWNER_CHANGE_REQUEST_PERMISSIONS.read,
      },
      {
        id: "chat",
        label: "Chat với khách",
        href: ADMIN_ROUTES.chat.list,
        icon: MessagesSquare,
        // BE `chat-conversations:VIEW_PAGE` (seed: SALES_STAFF, SALES_MANAGER, SYSTEM_ADMIN)
        permission: CHAT_PERMISSIONS.viewPage,
      },
      {
        // CHAT-HOP-DONG D4: câu hỏi nội bộ gửi đích danh — Kế toán / QL kho chỉ thấy mục này (không đọc hội thoại)
        id: "chat-requests",
        label: NAV_ITEM_LABELS.chatRequests,
        href: ADMIN_ROUTES.chat.requests.list,
        icon: MessageCircleQuestion,
        permission: CHAT_INTERNAL_REQUEST_PERMISSIONS.viewPage,
      },
      {
        id: "canned-responses",
        label: "Câu trả lời mẫu",
        href: ADMIN_ROUTES.chat.canned,
        icon: MessageSquareText,
        permission: CHAT_PERMISSIONS.cannedViewPage,
      },
      {
        id: "chat-reports",
        label: "Báo cáo chat",
        href: ADMIN_ROUTES.chat.agentsReport,
        icon: ChartColumn,
        // Chỉ người giám sát chat (SALES_MANAGER, SYSTEM_ADMIN): BE `chat-supervision:READ`
        permission: CHAT_PERMISSIONS.superviseRead,
      },
    ],
  },
  {
    // Quản lý thiết kế (docs 12): duyệt bản khách gửi, yêu cầu báo giá theo dự án (§4.8, §4.11)
    title: NAV_GROUP_LABELS.design,
    icon: PenTool,
    items: [
      {
        // Bước đầu của luồng duyệt (FE-01 §3.1): Nhân viên Sale xem trước, rồi mới tới Điều phối
        id: "design-sales-review",
        label: DESIGN_SALES_REVIEW_LABELS.navLabel,
        href: ADMIN_ROUTES.designSalesReviews.list,
        icon: UserRoundCheck,
        // `design-sales-reviews:VIEW_PAGE` (SALES_STAFF, SALES_MANAGER, SYSTEM_ADMIN)
        permission: DESIGN_SALES_REVIEW_PERMISSIONS.viewPage,
      },
      {
        id: "design-review",
        label: "Duyệt thiết kế",
        href: ADMIN_ROUTES.designReviewRounds.list,
        icon: ClipboardCheck,
        // `design-designs:APPROVE` (PRODUCTION_COORDINATOR, SYSTEM_ADMIN; V20261213000200) — không dùng VIEW_PAGE: SALES_STAFF cũng có, sẽ bị 403
        permission: DESIGN_PERMISSIONS.approve,
        // Chi tiết một thiết kế mở dưới `designs.reviewQueue/{id}` — vẫn thuộc mục này
        matchPrefixes: [ADMIN_ROUTES.designs.reviewQueue],
      },
      {
        // Id đã phát hành, giữ nguyên (hồ sơ công việc xếp mục theo id); màn trỏ sang yêu cầu theo dự án
        id: "design-quote-requests",
        label: DESIGN_QUOTE_REQUEST_LABELS.navLabel,
        href: ADMIN_ROUTES.designProjectQuoteRequests.list,
        icon: FileInput,
        // Chỉ còn yêu cầu theo dự án (BE PR #560); mã quyền giữ nguyên: VIEW_PAGE (SALES_STAFF, SALES_MANAGER)
        permission: DESIGN_QUOTE_REQUEST_PERMISSIONS.viewPage,
      },
      {
        // Nền, hình và mẫu chữ khách dùng trong studio (docs 12 §4.13): SALES_MANAGER, SYSTEM_ADMIN
        id: "design-library",
        label: DESIGN_LIBRARY_LABELS.navLabel,
        href: ADMIN_ROUTES.designLibrary.list,
        icon: Shapes,
        permission: DESIGN_LIBRARY_PERMISSIONS.viewPage,
      },
    ],
  },
  {
    // Wholesale in the order it runs: cost → pricing request → quote (14) → contract → order. The standard price page is
    // left out (owner 29/12): no quote is priced from it since the cost flow. It still opens by its address, because the
    // BE reads its first tier as the minimum of a pricing request.
    title: NAV_GROUP_LABELS.sales,
    icon: FileSignature,
    items: [
      {
        // Giá vốn & khung giá (C1): `sales-cost-sheets:VIEW_PAGE` (QLKD, Kế toán, Điều phối SX, Quản trị — V20270420000400).
        // Sale không có: giá vốn không đến tay Sale (BR-Q10)
        id: "cost-sheets",
        label: NAV_ITEM_LABELS.costSheets,
        href: ADMIN_ROUTES.costSheets.list,
        icon: Tags,
        permission: COST_SHEET_PERMISSIONS.viewPage,
        allPermissions: [COST_SHEET_PERMISSIONS.read],
      },
      {
        // Yêu cầu xin giá (HOP-DONG-API §2, §11): `sales-pricing-requests:VIEW_PAGE` (Sale, QLKD, Điều phối SX, Kế toán,
        // Quản trị); thay "Chờ giá vốn"
        id: "pricing-requests",
        label: NAV_ITEM_LABELS.pricingRequests,
        href: ADMIN_ROUTES.pricingRequests.list,
        icon: CalendarClock,
        permission: PRICING_REQUEST_PERMISSIONS.viewPage,
        allPermissions: [PRICING_REQUEST_PERMISSIONS.read],
        // Màn nhập giá vốn của một yêu cầu: địa chỉ nằm dưới "Giá vốn & khung giá" nhưng là trang của yêu cầu
        matchPrefixes: [ADMIN_ROUTES.pricingRequests.costsRoot],
      },
      {
        id: "quotes",
        label: "Báo giá",
        href: ADMIN_ROUTES.quotes.list,
        icon: FileSignature,
        permission: QUOTE_PERMISSIONS.viewPage,
      },
      {
        id: "contracts",
        label: CONTRACT_ESIGN_LABELS.title,
        href: CONTRACT_ESIGN_PATHS.route,
        icon: FileText,
        permission: SALES_CONTRACT_PERMISSIONS.read,
      },
      // L-6: Sale đi báo giá → hợp đồng → đơn trong cùng nhóm; mở chi tiết đơn (`/admin/orders/[id]`) vẫn sáng nhóm này
      // thay vì nhảy sang nhóm "Đơn hàng". Gate: xem được đơn VÀ làm báo giá (vai trò bán hàng).
      {
        id: "orders-sales",
        label: UI_LABELS.order.pageTitle,
        href: ADMIN_ROUTES.orders.list,
        icon: ClipboardList,
        permission: ORDER_PERMISSIONS.viewPage,
        anyPermission: [QUOTE_PERMISSIONS.viewPage],
      },
      // Chính sách biên thay "Cài đặt giá" (BE PR #680): `sales-margin-policies:VIEW_PAGE` (QLKD sửa; Kế toán, Điều phối
      // SX, Quản trị xem). Sale không có
      {
        id: "margin-policy",
        label: NAV_ITEM_LABELS.marginPolicy,
        href: ADMIN_ROUTES.marginPolicy,
        icon: SlidersHorizontal,
        permission: MARGIN_POLICY_PERMISSIONS.viewPage,
        allPermissions: [MARGIN_POLICY_PERMISSIONS.read],
      },
      // Bảng giá khuôn (23/12): `sales-plate-prices:VIEW_PAGE` (QLKD sửa; Sale, Điều phối SX, Kế toán, Quản trị xem)
      {
        id: "plate-prices",
        label: NAV_ITEM_LABELS.platePrices,
        href: ADMIN_ROUTES.platePrices,
        icon: Stamp,
        permission: PLATE_PRICE_PERMISSIONS.viewPage,
        allPermissions: [PLATE_PRICE_PERMISSIONS.read],
      },
      // Báo cáo biên (C12) ở nhóm Bán hàng (F6): `reporting-margins:VIEW_PAGE` (QLKD, Kế toán, Quản trị)
      {
        id: "margin-report",
        label: NAV_ITEM_LABELS.marginReport,
        href: ADMIN_ROUTES.reports.margins,
        icon: ChartColumn,
        permission: MARGIN_REPORT_PERMISSIONS.viewPage,
        allPermissions: [MARGIN_REPORT_PERMISSIONS.read],
      },
      {
        // VC-13: công tắc ghép đơn (Quản trị) — không có VIEW_PAGE. Bảng giá theo khoảng cách bỏ khỏi trang từ 18/12
        // (không còn phí vận chuyển trên báo giá)
        id: "freight-settings",
        label: NAV_ITEM_LABELS.freightSettings,
        href: ADMIN_ROUTES.freightSettings,
        icon: Settings2,
        anyPermission: [CONSOLIDATION_SETTING_PERMISSIONS.read],
      },
    ],
  },
  {
    // Quản lý đơn hàng (docs 17): đơn, yêu cầu huỷ (§4.8), giao thất bại, trả hàng (§4.10)
    title: NAV_GROUP_LABELS.order,
    icon: ListChecks,
    items: [
      {
        id: "orders",
        label: UI_LABELS.order.pageTitle,
        href: ADMIN_ROUTES.orders.list,
        icon: ClipboardList,
        permission: ORDER_PERMISSIONS.viewPage,
        // Người làm báo giá thấy "Đơn hàng" ở nhóm "Bán hàng" (L-6) — không hiện lần hai ở đây
        unlessPermission: QUOTE_PERMISSIONS.viewPage,
      },
      // Hàng đợi yêu cầu huỷ của khách: resource `sales-order-cancellations` không có VIEW_PAGE (chỉ READ / UPDATE) nên
      // gate bằng READ — seed BE: SALES_STAFF + SYSTEM_ADMIN.
      {
        id: "cancellations",
        label: CANCELLATION_REQUEST_LABELS.title,
        href: ADMIN_ROUTES.orders.cancellationRequests,
        icon: Ban,
        permission: CANCELLATION_REQUEST_PERMISSIONS.read,
      },
      // Lô hàng hoàn về (WF-05 BO-01): lịch sử lô bên vận chuyển mang về — BE `GET /orders/delivery-failures` đòi sales-orders:READ
      {
        id: "delivery-failures",
        label: DELIVERY_FAILURE_LABELS.title,
        href: ADMIN_ROUTES.orders.deliveryFailures,
        icon: PackageX,
        permission: ORDER_PERMISSIONS.read,
      },
      // Thẻ "Giao thiếu N thùng" chờ Sale chọn hướng rồi thực hiện (P7, docs 17 §4.16). Trang mở bằng `sales-orders:READ`,
      // nhưng chỉ người lập báo giá (Sale, quản trị) có việc ở đây — vai khác mở thẻ từ chi tiết đơn, menu của họ không dài thêm
      {
        id: "shortfall-cards",
        label: SHORTFALL_LABELS.section.title,
        href: ADMIN_ROUTES.orders.shortfallCards,
        icon: PackageMinus,
        permission: ORDER_PERMISSIONS.read,
        anyPermission: [QUOTE_PERMISSIONS.create],
      },
      // Yêu cầu trả hàng (docs 17 §4.10) — `sales-rmas:VIEW_PAGE`: Sale, Kế toán, Kho, Quản trị (WF-05 BO-16). Menu chỉ
      // cho người xử lý yêu cầu (Sale mở / duyệt / đề xuất, Kế toán duyệt hoàn tiền): Kho chỉ VIEW_PAGE + READ — làm việc
      // ở "Nhập hàng hoàn" / hàng cách ly, vẫn mở chi tiết RMA qua link trên các màn đó.
      {
        id: "returns",
        label: RETURN_LABELS.navLabel,
        href: RETURN_ROUTES.list,
        icon: Undo2,
        permission: RMA_PERMISSIONS.viewPage,
        anyPermission: [
          RMA_PERMISSIONS.create,
          RMA_PERMISSIONS.update,
          RMA_PERMISSIONS.approve,
          RMA_RESOLUTION_PERMISSIONS.propose,
          RMA_RESOLUTION_PERMISSIONS.approve,
        ],
      },
    ],
  },
  {
    // Sản xuất theo đơn bán (docs 17 §4.3, §4.12): Đơn sản xuất (lập từ đợt còn thiếu, theo dõi tới nhập kho) → tiến độ
    // đơn của khách (§E6, góc nhìn của Sale) → đơn vị
    title: PRODUCTION_LABELS.navGroup,
    icon: Factory,
    items: [
      {
        // Một mục: tab "Cần lập" + "Tiến độ" (lịch, docs 17 §4.12 — hiện khi có production-schedule) và "Tất cả"
        id: "production-orders",
        label: PRODUCTION_LABELS.order.pageTitle,
        href: ADMIN_ROUTES.productionOrders.list,
        icon: ClipboardList,
        // BE ProductionOrderController route `/production/orders`
        permission: PRODUCTION_ORDER_PERMISSIONS.viewPage,
      },
      {
        // Việc mẫu in (D137): ba ngăn cần mở vòng / chờ khách / cần in lại của Điều phối sản xuất. Như BE
        // (`ProductionSampleQueueController`, `production-orders:READ`): đọc hàng chờ chỉ cần READ; nút việc trên hàng
        // tự tắt khi thiếu `:UPDATE` (BE kiểm lại).
        id: "production-sample-queue",
        label: SAMPLE_QUEUE_LABELS.pageTitle,
        href: ADMIN_ROUTES.productionOrders.sampleQueue,
        icon: Camera,
        permission: PRODUCTION_ORDER_PERMISSIONS.read,
      },
      {
        // Tiến độ đơn của khách (§E6): đọc mới chỉ trả thông tin Sale cần (BE `GET /production-progress`, cùng
        // `production-schedule:READ` với tab "Tiến độ" của Đơn sản xuất). BE kiểm lại quyền.
        id: "order-progress",
        label: NAV_ITEM_LABELS.orderProgress,
        href: ADMIN_ROUTES.orderProgress,
        icon: Activity,
        permission: PRODUCTION_SCHEDULE_PERMISSIONS.viewPage,
        // §E6: trang cần cả quyền đọc dữ liệu tiến độ
        allPermissions: [PRODUCTION_SCHEDULE_PERMISSIONS.read],
      },
      {
        // Xác nhận đáp ứng (HOP-DONG-API §3): `production-pricing-routes:VIEW_PAGE` (Điều phối SX xác nhận; Kế toán xem)
        id: "pricing-routes",
        label: NAV_ITEM_LABELS.pricingRoutes,
        href: ADMIN_ROUTES.pricingRoutes.list,
        icon: Route,
        permission: PRICING_ROUTE_PERMISSIONS.viewPage,
        allPermissions: [PRICING_ROUTE_PERMISSIONS.read],
      },
      {
        id: "workshops",
        label: WORKSHOP_LABELS.pageTitle,
        href: ADMIN_ROUTES.workshops,
        icon: Factory,
        // BE không có mã VIEW_PAGE cho xưởng: trang mở bằng READ
        permission: WORKSHOP_PERMISSIONS.read,
      },
      {
        // Bộ khuôn (C10): `production-plate-sets:VIEW_PAGE` (Điều phối SX sửa; QLKD, Kế toán, Quản trị xem)
        id: "plate-sets",
        label: NAV_ITEM_LABELS.plateSets,
        href: ADMIN_ROUTES.plateSets.list,
        icon: Palette,
        permission: PLATE_SET_PERMISSIONS.viewPage,
        allPermissions: [PLATE_SET_PERMISSIONS.read],
      },
    ],
  },
  {
    // Nhập kho thành phẩm (docs 03): phiếu theo Đơn sản xuất (§4.1) và phiếu hàng hoàn (§4.2)
    title: NAV_GROUP_LABELS.receiving,
    icon: PackagePlus,
    items: [
      {
        id: "receipts",
        label: "Phiếu nhận",
        href: ADMIN_ROUTES.receipts.list,
        icon: FileText,
        permission: GOODS_RECEIPT_PERMISSIONS.viewPage,
      },
      // Phiếu nhập hàng hoàn (docs 03 §4.2, BR-14) — phiếu nhận loại RETURN, cùng quyền phiếu nhận (WF-05 BO-16)
      {
        id: "return-receipts",
        label: RETURN_RECEIPT_LABELS.navLabel,
        href: RETURN_ROUTES.receipts.list,
        icon: PackageOpen,
        permission: GOODS_RECEIPT_PERMISSIONS.viewPage,
      },
    ],
  },
  {
    // Module 06 tách tab riêng: luôn chọn kho làm việc trước (panel riêng), trang theo kho dưới prefix
    title: UI_LABELS.warehouseMap.workspace.navGroup,
    icon: MapPin,
    // Gốc tab: được gán đúng một kho → vào thẳng kho đó; còn lại → Danh mục kho (spec 2026-11-22 §5.3)
    href: ADMIN_ROUTES.warehouseMap.root,
    panel: WarehouseNavPanel,
    panelTitle: WarehouseSwitcher,
    items: [
      {
        id: "warehouses",
        label: UI_LABELS.warehouseMap.listTitle,
        href: ADMIN_ROUTES.warehouses.list,
        icon: WarehouseIcon,
        // BE WarehouseController @PermissionResource route `/admin/warehouses`
        permission: WAREHOUSE_PERMISSIONS.viewPage,
      },
      {
        id: "warehouse-workspace",
        label: UI_LABELS.warehouseMap.workspace.navGroup,
        href: ADMIN_ROUTES.warehouseMap.root,
        icon: MapIcon,
        // Thấy tab khi được vào ít nhất một trang của kho (bản đồ, gợi ý vị trí, màn vận hành — spec 2026-11-22 §5.6)
        anyPermission: WORKSPACE_PERMISSIONS,
        breadcrumbTail: warehouseBreadcrumbTail,
      },
      {
        id: "warehouse-capacity",
        label: UI_LABELS.warehouseCapacity.pageTitle,
        href: ADMIN_ROUTES.warehouseCapacity.list,
        icon: Gauge,
        // BE WarehouseCapacityController (resource `warehouse-capacity`): Quản lý kho, Sale, Điều phối SX, QLKD
        permission: WAREHOUSE_CAPACITY_PERMISSIONS.viewPage,
      },
    ],
  },
  {
    // Kiểm soát tồn (docs 20) — kiểm kê, di chuyển nội bộ (11) nằm trong tab theo kho
    title: NAV_GROUP_LABELS.inventory,
    icon: Boxes,
    items: [
      {
        id: "stock-overview",
        label: INVENTORY_LABELS.overviewTitle,
        href: INVENTORY_ROUTES.overview,
        icon: Boxes,
        // Danh sách SKU (gộp "Hồ sơ hàng tồn", 2026-12) — cổng trang là VIEW_PAGE của resource
        // inventory-inventory-items; chi tiết hiện tồn theo quyền đọc của từng mục.
        permission: INVENTORY_ITEM_PERMISSIONS.viewPage,
      },
      {
        // Tra cứu mọi thùng theo LPN / SKU / vị trí / lô (docs 20 §4.1) — route BE khai báo cho inventory-stock-packages
        id: "stock-packages",
        label: CARTON_LIST_LABELS.title,
        href: INVENTORY_ROUTES.cartons,
        icon: ScanBarcode,
        permission: STOCK_PACKAGE_PERMISSIONS.viewPage,
      },
      {
        id: "movements",
        label: "Lịch sử biến động",
        href: INVENTORY_ROUTES.movements,
        icon: HistoryIcon,
        permission: INVENTORY_PERMISSIONS.movementViewPage,
      },
      // Di chuyển nội bộ (docs 11) đã vào tab "Kho" — làm việc theo một kho (spec 2026-11-22)
      // Kiểm kê (docs 20) đã vào tab "Kho" — làm việc theo một kho (spec 2026-11-22)
      {
        id: "adjustments",
        label: "Điều chỉnh tồn",
        href: INVENTORY_ROUTES.adjustments,
        icon: SlidersHorizontal,
        permission: INVENTORY_PERMISSIONS.adjustmentViewPage,
      },
      {
        id: "quarantine",
        label: QUARANTINE_LABELS.title,
        href: INVENTORY_ROUTES.quarantine,
        icon: PackageX,
        // Chỉ Quản lý kho cách ly / gỡ cách ly (docs 20 BR-21): StockPackageController UPDATE
        permission: STOCK_PACKAGE_PERMISSIONS.update,
      },
      {
        // Báo cáo Xuất–nhập–tồn theo kho / SKU (§E9) — BE `reporting-stock-summary`, kiểm lại phạm vi kho
        id: "stock-summary",
        label: NAV_ITEM_LABELS.stockSummary,
        href: ADMIN_ROUTES.reports.stockSummary,
        icon: FileSpreadsheet,
        permission: STOCK_SUMMARY_PERMISSIONS.viewPage,
        // Cổng trang §E9: VIEW_PAGE + READ
        allPermissions: [STOCK_SUMMARY_PERMISSIONS.read],
      },
      {
        // Truy xuất lô: nguồn gốc và đơn đã lấy hàng của một lô (§E10) — BE `inventory-lot-traces`
        id: "lot-trace",
        label: NAV_ITEM_LABELS.lotTrace,
        href: ADMIN_ROUTES.lots.list,
        icon: Waypoints,
        permission: LOT_TRACE_PERMISSIONS.viewPage,
        // Cổng trang §E10: VIEW_PAGE + READ
        allPermissions: [LOT_TRACE_PERMISSIONS.read],
      },
    ],
  },
  {
    // Giao hàng (docs 09) — lấy hàng, kiểm thùng, cất lại (07, 08) nằm trong tab theo kho
    title: NAV_GROUP_LABELS.shipping,
    icon: Truck,
    items: [
      {
        id: "shipments",
        label: UI_LABELS.shipping.shipments.title,
        href: ADMIN_ROUTES.shipments.list,
        icon: PackageOpen,
        permission: SHIPMENT_PERMISSIONS.viewPage,
      },
      {
        id: "load-plans",
        label: UI_LABELS.loadPlan.pageTitle,
        href: ADMIN_ROUTES.loadPlans.list,
        icon: CalendarClock,
        // Resource riêng `fulfillment-load-plans` (BE PR #161)
        permission: LOAD_PLAN_PERMISSIONS.viewPage,
      },
      {
        id: "loads",
        label: UI_LABELS.shipping.loads.title,
        href: ADMIN_ROUTES.loads.list,
        icon: Truck,
        permission: SHIPMENT_PERMISSIONS.viewPage,
      },
      {
        id: "load-estimate-trial",
        label: TRIAL_LABELS.pageTitle,
        href: ADMIN_ROUTES.loadEstimateTrial,
        icon: FlaskConical,
        // SCRUM-474 TRIAL-FLOW (LP2-9): chạy thử không lưu, quyền của BE `POST /load-estimates/trial`
        permission: LOAD_ESTIMATE_PERMISSIONS.create,
      },
      {
        id: "vehicles",
        label: UI_LABELS.vehicle.pageTitle,
        href: ADMIN_ROUTES.vehicles,
        icon: Truck,
        // Xe của công ty theo kho (docs 09 BR-48, XR-1)
        permission: VEHICLE_PERMISSIONS.viewPage,
      },
      {
        id: "drivers",
        label: UI_LABELS.driver.pageTitle,
        href: ADMIN_ROUTES.drivers,
        icon: IdCard,
        // Hồ sơ tài xế theo kho (docs 09 §2–§3, BR-48) — cạnh "Xe", cùng người quản lý
        permission: DRIVER_PERMISSIONS.viewPage,
      },
      {
        id: "vehicle-types",
        label: UI_LABELS.vehicleType.pageTitle,
        href: ADMIN_ROUTES.vehicleTypes,
        icon: TruckElectric,
        permission: VEHICLE_TYPE_PERMISSIONS.viewPage,
      },
    ],
  },
  {
    // Thanh toán theo hợp đồng & công nợ (docs 15), hoá đơn điện tử (docs 21) — việc của Kế toán
    title: PAYMENT_LABELS.navGroup,
    icon: Banknote,
    items: [
      {
        id: "installments",
        label: PAYMENT_LABELS.installments.navLabel,
        href: PAYMENT_ROUTES.installments.list,
        icon: CalendarClock,
        // BE `payment-installments` (route `/payment/installments`): VIEW_PAGE mở trang
        permission: PAYMENT_INSTALLMENT_PERMISSIONS.viewPage,
      },
      {
        id: "payment-receipts",
        label: PAYMENT_LABELS.receipts.navLabel,
        href: PAYMENT_ROUTES.receipts.list,
        icon: ReceiptText,
        permission: PAYMENT_RECEIPT_PERMISSIONS.viewPage,
      },
      {
        // Chuyển khoản SePay không khớp — hàng chờ của Kế toán (BE `payment-bank-transactions`, PR #490)
        id: "bank-transactions",
        label: BANK_TRANSACTION_LABELS.navLabel,
        href: BANK_TRANSACTION_ROUTES.list,
        icon: ArrowLeftRight,
        permission: BANK_TRANSACTION_PERMISSIONS.viewPage,
      },
      {
        // Công nợ theo khách (BO-UX-37, BE `GET /reports/receivables`, resource `reporting-receivables`); máy chủ chưa
        // có endpoint thì trang tự chuyển sang đợt `owing=true`
        id: "receivables",
        label: RECEIVABLES_LABELS.navLabel,
        href: PAYMENT_ROUTES.receivables,
        icon: Landmark,
        permission: RECEIVABLES_REPORT_PERMISSIONS.viewPage,
      },
      {
        // Sổ dòng tiền (duyệt 05/12): tài khoản ngân hàng công ty, số dư đầu / cuối kỳ, từng giao dịch SePay — `payment-bank-ledger`,
        // cổng trang VIEW_PAGE (đọc cần thêm READ). Chỉ Kế toán và Quản trị hệ thống.
        id: "bank-ledger",
        label: NAV_ITEM_LABELS.bankLedger,
        href: PAYMENT_ROUTES.bankLedger,
        icon: BookCheck,
        permission: BANK_LEDGER_PERMISSIONS.viewPage,
        allPermissions: [BANK_LEDGER_PERMISSIONS.read],
      },
      // Đơn treo vì tín dụng — Kế toán duyệt / từ chối (docs 15 §4.3 bước 10). Mục riêng, gate bằng quyền
      // credit hold: ACCOUNTANT không có sales-orders:VIEW_PAGE (BE V20261013000400).
      {
        id: "credit-holds",
        label: UI_LABELS.order.creditHoldsTitle,
        href: ADMIN_ROUTES.orders.creditHolds,
        icon: ShieldAlert,
        permission: CREDIT_HOLD_PERMISSIONS.viewPage,
      },
      {
        // Đề nghị cấp hạn mức (15 §4.3 bước 9–11a): Sale ghi ý kiến, Kế toán duyệt (BE `customer-credit-requests`)
        id: "credit-requests",
        label: CREDIT_REQUEST_LABELS.navLabel,
        href: CREDIT_REQUEST_ROUTES.list,
        icon: BadgeDollarSign,
        permission: CREDIT_REQUEST_PERMISSIONS.viewPage,
      },
      {
        // Lịch thanh toán mặc định chờ duyệt (§E4, BE `GET /customers/payment-schedules`): việc của người duyệt lịch
        // có đợt trả sau giao — gate APPROVE, BE kiểm lại.
        id: "payment-schedule-queue",
        label: NAV_ITEM_LABELS.paymentScheduleQueue,
        href: ADMIN_ROUTES.paymentSchedules,
        icon: CalendarCheck,
        permission: PAYMENT_SCHEDULE_PERMISSIONS.approve,
        // Cổng trang §E4: APPROVE + READ
        allPermissions: [PAYMENT_SCHEDULE_PERMISSIONS.read],
      },
      {
        id: "refunds",
        label: PAYMENT_LABELS.refunds.navLabel,
        href: PAYMENT_ROUTES.refunds.list,
        icon: Undo2,
        permission: PAYMENT_REFUND_PERMISSIONS.viewPage,
      },
      {
        // D58 §2.L: phí giao lại đã huỷ sau khi khách trả — Kế toán chuyển trả rồi ghi vào đây. Việc của người làm hoàn
        // tiền (VIEW_PAGE hoàn tiền) và đọc được đơn (`sales-orders:READ`, cổng của trang); BE kiểm lại.
        id: "redelivery-refunds",
        label: REDELIVERY_REFUND_LABELS.navLabel,
        href: PAYMENT_ROUTES.redeliveryRefunds,
        icon: Undo2,
        permission: PAYMENT_REFUND_PERMISSIONS.viewPage,
        allPermissions: [ORDER_PERMISSIONS.read],
      },
      {
        // HOP-DONG-API-L6 §D: Kế toán nhập phí giao lại của quyết định do lỗi khách (không có VIEW_PAGE: READ + CREATE)
        id: "redelivery-fees",
        label: NAV_ITEM_LABELS.redeliveryFees,
        href: PAYMENT_ROUTES.redeliveryFees,
        icon: Truck,
        permission: REDELIVERY_FEE_PERMISSIONS.read,
        allPermissions: [REDELIVERY_FEE_PERMISSIONS.create],
      },
      {
        // HOP-DONG-API-L6 §E: Kế toán nhập phụ phí đổi địa chỉ sau khi ký
        id: "address-surcharges",
        label: NAV_ITEM_LABELS.addressSurcharges,
        href: PAYMENT_ROUTES.addressSurcharges,
        icon: MapPin,
        permission: ADDRESS_CHANGE_FEE_PERMISSIONS.read,
        allPermissions: [ADDRESS_CHANGE_FEE_PERMISSIONS.create],
      },
      {
        // Hoá đơn VAT điện tử theo lần giao (docs 21) — BE `einvoices` (route `/invoicing/einvoices`)
        id: "einvoices",
        label: EINVOICE_LABELS.list.navLabel,
        href: EINVOICE_ROUTES.list,
        icon: FileText,
        permission: EINVOICE_PERMISSIONS.viewPage,
      },
      {
        // Bảng kê hoá đơn đã phát hành theo kỳ, xuất CSV cho phần mềm kế toán (docs 21)
        id: "einvoice-register",
        label: "Bảng kê hoá đơn",
        href: EINVOICE_ROUTES.register,
        icon: TableProperties,
        // Bảng kê toàn công ty là việc của người xuất số liệu kế toán (§E1): Sale đọc hoá đơn của khách mình nhưng
        // không thấy bảng kê. Trang cần thêm VIEW_PAGE + đọc mọi khách (§E8, BE P-6) — thiếu thì không hiện mục.
        permission: EINVOICE_PERMISSIONS.export,
        allPermissions: [EINVOICE_PERMISSIONS.viewPage, EINVOICE_SCOPE_PERMISSIONS.allCustomers],
      },
      {
        // Cấu hình nhà cung cấp hoá đơn điện tử (docs 21 BR-10) — `einvoice-settings` không có VIEW_PAGE
        id: "einvoice-settings",
        label: "Cấu hình hoá đơn",
        href: EINVOICE_ROUTES.settings,
        icon: Settings,
        permission: EINVOICE_SETTINGS_PERMISSIONS.read,
      },
      {
        // Thuế suất GTGT theo kỳ (chủ dự án 21/12/2026) — cổng trang `sales-tax-rate-periods:VIEW_PAGE` (V20270421009800);
        // Kế toán thêm / sửa kỳ sắp tới
        id: "tax-rates",
        label: "Thuế suất GTGT",
        href: EINVOICE_ROUTES.taxRates,
        icon: Percent,
        permission: TAX_RATE_PERIOD_PERMISSIONS.viewPage,
      },
      {
        // Tổng quan tài chính (duyệt 05/12): kỳ dùng chung, số tiền bấm được xuống từng dòng — `reporting-finance`, cổng trang
        // VIEW_PAGE + READ. Với Kế toán đứng ở nhóm "Báo cáo" của hồ sơ.
        id: "finance-overview",
        label: NAV_ITEM_LABELS.financeOverview,
        href: ADMIN_ROUTES.reports.finance,
        icon: ChartColumn,
        permission: REPORTING_FINANCE_PERMISSIONS.viewPage,
        allPermissions: [REPORTING_FINANCE_PERMISSIONS.read],
      },
      {
        // Thanh toán theo hợp đồng ký trong kỳ (duyệt 05/12) — cùng quyền `reporting-finance`
        id: "contract-payments",
        label: NAV_ITEM_LABELS.contractPayments,
        href: ADMIN_ROUTES.reports.contractPayments,
        icon: FileSignature,
        permission: REPORTING_FINANCE_PERMISSIONS.viewPage,
        allPermissions: [REPORTING_FINANCE_PERMISSIONS.read],
      },
    ],
  },
  {
    title: NAV_GROUP_LABELS.system,
    icon: ShieldCheck,
    items: [
      {
        id: "users",
        label: "Người dùng",
        href: ADMIN_ROUTES.users.list,
        icon: UserCog,
        // Cổng theo READ (BE `identity-users:READ`), cùng kiểu menu "Phân quyền" ngay dưới
        permission: IDENTITY_PERMISSIONS.usersRead,
      },
      {
        id: "rbac",
        label: "Phân quyền",
        href: ADMIN_ROUTES.permissions,
        icon: ShieldCheck,
        permission: IDENTITY_PERMISSIONS.rbacRead,
      },
    ],
  },
];

/** Một mục menu của trợ lý AI: nằm trong nhóm `groupTitle`, ngay sau mục `afterId` (`null` = cuối nhóm). */
export interface AssistantNavEntry {
  groupTitle: string;
  afterId: string | null;
  item: NavItem;
}

/**
 * Mục menu của trợ lý AI (kế hoạch v2 FE-2, FE-3, FE-7) — khai RIÊNG, không nằm trong literal `NAV_GROUPS`: cờ
 * `ASSISTANT_UI` tắt thì danh mục giống hệt trước khi có trợ lý (test cũ so đúng danh sách từng nhóm). Chèn vào bằng
 * `navGroupsFor(true)`. `assistantOnly` giữ làm lớp phòng thủ thứ hai trong `navItemVisibility`.
 */
export const ASSISTANT_NAV_ENTRIES: readonly AssistantNavEntry[] = [
  {
    groupTitle: PRODUCTION_LABELS.navGroup,
    afterId: "production-orders",
    item: {
      // Trợ lý AI (kế hoạch v2 FE-3): đơn sản xuất trễ / có nguy cơ trễ cần đôn đốc. Chỉ hiện khi bật cờ.
      // BE `GET /assistant/production-follow-ups` gate `production-orders:READ` — BE kiểm lại.
      id: "assistant-follow-ups",
      label: ASSISTANT_NAV_LABELS.followUps,
      href: ASSISTANT_ROUTES.productionFollowUps,
      icon: CalendarClock,
      permission: ASSISTANT_PERMISSIONS.productionFollowUps,
      assistantOnly: true,
    },
  },
  {
    groupTitle: PAYMENT_LABELS.navGroup,
    afterId: "installments",
    item: {
      // Trợ lý AI (kế hoạch v2 FE-2): đợt quá hạn / tới hạn trong 7 ngày, xếp theo mức cần đòi. Chỉ hiện khi bật cờ.
      // BE `GET /assistant/collections` gate `payment-installments:READ` — BE kiểm lại.
      id: "assistant-collections",
      label: ASSISTANT_NAV_LABELS.collections,
      href: ASSISTANT_ROUTES.collections,
      icon: HandCoins,
      permission: ASSISTANT_PERMISSIONS.collections,
      assistantOnly: true,
    },
  },
  {
    groupTitle: NAV_GROUP_LABELS.system,
    afterId: null,
    item: {
      // Trợ lý AI (contract §5.1): câu trả lời bị chấm, để quản trị chép thành ca kiểm thử
      id: "assistant-feedback",
      label: ASSISTANT_ADMIN_NAV_LABELS.markedAnswers,
      href: ASSISTANT_ROUTES.markedAnswers,
      icon: ThumbsDown,
      permission: ASSISTANT_PERMISSIONS.feedbackRead,
      assistantOnly: true,
    },
  },
  {
    groupTitle: NAV_GROUP_LABELS.system,
    afterId: null,
    item: {
      // Trợ lý AI (contract §5.2): lượt dùng theo ngày, tính năng, vai trò
      id: "assistant-usage",
      label: ASSISTANT_ADMIN_NAV_LABELS.usage,
      href: ASSISTANT_ROUTES.usage,
      icon: ChartColumn,
      permission: ASSISTANT_PERMISSIONS.usageRead,
      assistantOnly: true,
    },
  },
];

/** Danh mục menu theo cờ trợ lý: tắt → đúng `NAV_GROUPS`; bật → chèn `ASSISTANT_NAV_ENTRIES` vào đúng chỗ. Hàm thuần. */
export function navGroupsFor(assistantUi: boolean): NavGroup[] {
  if (!assistantUi) return NAV_GROUPS;
  return NAV_GROUPS.map((navGroup) => {
    const entries = ASSISTANT_NAV_ENTRIES.filter((entry) => entry.groupTitle === navGroup.title);
    if (entries.length === 0) return navGroup;
    const items = [...navGroup.items];
    for (const entry of entries) {
      const after = entry.afterId === null ? -1 : items.findIndex((i) => i.id === entry.afterId);
      items.splice(after === -1 ? items.length : after + 1, 0, entry.item);
    }
    return { ...navGroup, items };
  });
}

/* -------------------------------------------------------------------------- */
/*  Breadcrumb helper                                                        */
/* -------------------------------------------------------------------------- */

export interface BreadcrumbItem {
  label: string;
  href?: string;
  /** Hiện component này thay chữ (vd nút đổi kho kiểu Vercel); `label` vẫn là tên cho test / a11y. */
  render?: ComponentType;
}

/** Đoạn cuối URL là trang con của một bản ghi: `/<module>/<id>/<đoạn>` → "… / <id> / <nhãn>". */
const SUBPAGE_LABELS: Record<string, string> = {
  edit: "Chỉnh sửa",
  /** `/sales/pricing-requests/<id>/revision` — gửi lại bản sửa của yêu cầu xin giá. */
  revision: PRICING_REQUEST_FORM_LABELS.reviseTitle,
  manifest: UI_LABELS.shipping.manifest.title,
  /** `/load-plans/<id>/vehicles/<seq>/print` — phiếu xếp hàng của một xe (SCRUM-287 PR F6). */
  print: LOAD_PLAN_PRINT_LABELS.documentTitle,
  /** `/products/<id>/variants/<variantId>/print-config` — cấu hình in của một biến thể (module 12). */
  [PRINT_CONFIG_SEGMENT]: PRINT_CONFIG_PAGE_LABELS.pageTitle,
};

/** A page of a record whose address stands elsewhere: the prefix before the record's id → "… / <id> / <nhãn>". */
const PAGE_OF_RECORD_LABELS: Readonly<Record<string, string>> = {
  [ADMIN_ROUTES.pricingRequests.costsRoot]: COSTING_LABELS.entry.title,
};

const DETAIL_LABEL_BY_ROUTE: Record<string, string> = {
  "/admin/products/create": "Tạo sản phẩm",
  [ADMIN_ROUTES.pricingRequests.create()]: PRICING_REQUEST_FORM_LABELS.createTitle,
  [ADMIN_ROUTES.printMethods.create]: PRINT_METHOD_LABELS.newTitle,
  [ADMIN_ROUTES.designLibrary.textCreate]: TEXT_TEMPLATE_LABELS.createTitle,
  [ADMIN_ROUTES.designLibrary.sampleCreate]: LIBRARY_SAMPLE_LABELS.createTitle,
  [ADMIN_ROUTES.customers.create]: "Tạo khách hàng",
  [INVENTORY_ROUTES.createAdjustment]: INVENTORY_LABELS.createAdjustment,
  [ADMIN_ROUTES.loadPlans.create]: UI_LABELS.loadPlan.create,
  // No menu entry leads here any more; the page keeps its name for whoever opens its address
  [ADMIN_ROUTES.standardPrices.list]: STANDARD_PRICE_UI_LABELS.navLabel,
  // Danh sách đứng sau một con số của màn tài chính (nằm dưới mục "Tổng quan tài chính")
  [ADMIN_ROUTES.reports.financeInstallments]: FINANCE_REPORT_LABELS.installments.pageTitle,
  [ADMIN_ROUTES.reports.financeVehicleCosts]: FINANCE_REPORT_LABELS.vehicleCosts.pageTitle,
};

/** Luật thấy một mục theo bộ kiểm quyền `can` — thiếu mã bắt buộc thì ẩn; mục không khai quyền luôn hiện. */
export function navItemVisibility(
  can: (code: PermissionCode) => boolean,
  /** Cờ trợ lý AI; tắt (mặc định) → ẩn mục `assistantOnly`. */
  assistantUi = false,
): (item: NavItem) => boolean {
  return (item) =>
    (!item.assistantOnly || assistantUi) &&
    (!item.permission || can(item.permission)) &&
    (!item.anyPermission || item.anyPermission.some(can)) &&
    (!item.allPermissions || item.allPermissions.every(can)) &&
    (!item.unlessPermission || !can(item.unlessPermission));
}

/** Required capabilities fail closed; unassigned items remain visible. */
export function useCanSeeNavItem(): (item: NavItem) => boolean {
  return navItemVisibility(usePermissionChecker(), useAssistantUi());
}

/** Mỗi mục tự gate theo quyền của chính nó; nhóm không còn mục nào thì bỏ (không hiện tiêu đề rỗng). */
export function visibleNavGroups(
  canSeeItem: (item: NavItem) => boolean,
  /** Cờ `ASSISTANT_UI`: bật → có mục trợ lý (`navGroupsFor`). */
  assistantUi = false,
): NavGroup[] {
  return resolveNav("all", canSeeItem, [], assistantUi);
}

/**
 * Menu đã tính cho hồ sơ công việc (§E1) — MỘT danh sách cho sidebar, tìm nhanh trang và nhãn breadcrumb. `all` hoặc
 * quyền chưa tải (`undefined`) → bố cục danh mục `NAV_GROUPS`.
 */
export function resolveNav(
  profile: WorkProfileChoice | undefined,
  canSeeItem: (item: NavItem) => boolean,
  /** Hồ sơ người dùng khớp: ≥ 2 → không ẩn mục nào của hồ sơ (QUYET-DINH B7). */
  matching: readonly WorkProfileKey[] = [],
  /** Cờ `ASSISTANT_UI`: bật → có mục trợ lý; tắt → mục trợ lý không có trong danh mục, id trong hồ sơ bị bỏ qua. */
  assistantUi = false,
): NavGroup[] {
  return resolveProfileNav(
    navGroupsFor(assistantUi),
    profile,
    canSeeItem,
    matching,
    workProfilesFor(assistantUi),
  );
}

/** Độ dài tiền tố href (hoặc `matchPrefixes`) khớp `pathname`; 0 = không khớp. */
function matchLength(item: Pick<NavItem, "href" | "matchPrefixes">, pathname: string): number {
  if (item.href === ADMIN_ROUTES.home) return pathname === item.href ? item.href.length : 0;
  return Math.max(
    0,
    ...[item.href, ...(item.matchPrefixes ?? [])]
      .filter((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
      .map((prefix) => prefix.length),
  );
}

/**
 * Mục menu đang mở: khớp dài nhất trong các mục được thấy — `/admin/orders/credit-holds` sáng
 * mục hàng đợi công nợ, không sáng kèm "Đơn hàng" (`/admin/orders`). `/admin` chỉ khớp đúng.
 */
export function findActiveNavHref(
  pathname: string,
  items: readonly Pick<NavItem, "href" | "matchPrefixes">[],
): string | undefined {
  return items
    .map((item) => ({ item, length: matchLength(item, pathname) }))
    .filter((entry) => entry.length > 0)
    .sort((a, b) => b.length - a.length)[0]?.item.href;
}

/**
 * Mục menu của breadcrumb — tìm trong cả danh mục (kể cả mục hồ sơ đang ẩn). Route chưa có mục nào thì rơi về trang chủ
 * (`/admin`), như trước khi có `matchPrefixes`: breadcrumb vẫn dẫn về trang chủ thay vì chỉ có chữ "Back-office". Hai mục
 * cùng href ("Đơn hàng" ở hai nhóm) → ưu tiên mục người dùng thấy được.
 */
function findNavItem(
  pathname: string,
  canSeeItem: (item: NavItem) => boolean,
  assistantUi: boolean,
): NavItem | undefined {
  const items = navGroupsFor(assistantUi).flatMap((group) => group.items);
  const best = items
    .map((item) => ({ item, length: matchLength(item, pathname), seen: canSeeItem(item) }))
    .filter((entry) => entry.length > 0)
    .sort((a, b) => b.length - a.length || Number(b.seen) - Number(a.seen))[0]?.item;
  if (best) return best;
  return pathname.startsWith(`${ADMIN_ROUTES.home}/`)
    ? items.find((item) => item.href === ADMIN_ROUTES.home)
    : undefined;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/**
 * Đoạn URL làm nhãn khi trang chưa / không gắn nhãn: mã người đọc được (`BDG`, `GR-…`) giữ nguyên; UUID thì "Chi tiết" —
 * không hiện id kỹ thuật lên UI (backoffice-erp-ui B17b), kể cả lúc nhãn thật đang tải hay trang 404.
 */
function readableSegment(segment: string): string {
  const text = segment ? decodeURIComponent(segment) : "";
  return text && !UUID_RE.test(text) ? text : "Chi tiết";
}

export function buildBreadcrumbItems(
  pathname: string,
  canSeeItem: (item: NavItem) => boolean = () => true,
  /** Nhãn thay cho id trong URL (vd UUID → mã NCC). Không có → hiện đoạn URL, trừ UUID (→ "Chi tiết", B17b). */
  labelFor: (id: string) => string | undefined = () => undefined,
  /** Cờ `ASSISTANT_UI`: bật → trang trợ lý có mục menu cho breadcrumb. */
  assistantUi = false,
  /** Name of the home page. A work profile calls it what its menu calls it, so the page has one name. */
  rootLabel: string = UI_LABELS.shell.breadcrumbRoot,
): BreadcrumbItem[] {
  const items: BreadcrumbItem[] = [{ label: rootLabel, href: ADMIN_ROUTES.home }];
  if (pathname === ADMIN_ROUTES.home) return items;

  const navItem = findNavItem(pathname, canSeeItem, assistantUi);
  if (!navItem) return items;

  // Route anh em (`matchPrefixes`) là trang gốc của chính nó: chỉ hiện tên mục menu.
  const sibling = navItem.matchPrefixes?.some((prefix) => pathname === prefix) ?? false;
  const isListPage = pathname === navItem.href || sibling;
  // Thiếu quyền vào menu này → chỉ hiện chữ, không dẫn tới trang sẽ bị chặn
  const linkable = canSeeItem(navItem);
  // A page with no menu entry falls back to the home page: do not name it twice when the root already carries its name
  if (navItem.href !== ADMIN_ROUTES.home || navItem.label !== rootLabel)
    items.push({
      label: navItem.label,
      href: isListPage || !linkable ? undefined : navItem.href,
    });

  const elsewhere = navItem.matchPrefixes?.find((prefix) => pathname.startsWith(`${prefix}/`));
  if (elsewhere && Object.hasOwn(PAGE_OF_RECORD_LABELS, elsewhere)) {
    const id = pathname.slice(elsewhere.length + 1);
    items.push({
      label: labelFor(id) ?? readableSegment(id),
      href: linkable ? `${navItem.href}/${id}` : undefined,
    });
    items.push({ label: PAGE_OF_RECORD_LABELS[elsewhere] ?? "" });
    return items;
  }
  if (!isListPage && navItem.breadcrumbTail) {
    const rest = pathname
      .slice(navItem.href.length + 1)
      .split("/")
      .filter(Boolean);
    return [...items, ...navItem.breadcrumbTail(rest, labelFor)];
  }
  if (!isListPage) {
    const rest = pathname
      .slice(navItem.href.length + 1)
      .split("/")
      .filter(Boolean);
    // `/<module>/<id>/edit` → "… / <id> / Chỉnh sửa" thay vì chữ "edit"
    const last = rest.at(-1) ?? "";
    // Object.hasOwn: đoạn URL như "constructor" không được trả về hàm của Object.prototype
    const subpage =
      rest.length >= 2 && Object.hasOwn(SUBPAGE_LABELS, last) ? SUBPAGE_LABELS[last] : undefined;
    // `/products/<id>/variants/<variantId>[/print-config]`: "… / <mã sản phẩm> / <SKU> [/ Cấu hình in]", mỗi đoạn dẫn
    // về trang của nó (sản phẩm, biến thể).
    if (rest[1] === VARIANTS_SEGMENT && rest.length >= 3) {
      const [id = "", , variantId = ""] = rest;
      items.push({
        label: labelFor(id) ?? readableSegment(id),
        href: linkable ? `${navItem.href}/${id}` : undefined,
      });
      items.push({
        label: labelFor(variantId) ?? readableSegment(variantId),
        href:
          subpage && linkable
            ? `${navItem.href}/${id}/${VARIANTS_SEGMENT}/${variantId}`
            : undefined,
      });
      if (subpage) items.push({ label: subpage });
      return items;
    }
    if (subpage) {
      // Trang nằm sâu hơn một cấp (`<id>/vehicles/<seq>/print`): bản ghi vẫn là đoạn đầu tiên.
      const deep = last === "print";
      const id = (deep ? rest.slice(0, 1) : rest.slice(0, -1)).join("/");
      items.push({
        label: labelFor(id) ?? readableSegment(id),
        href: linkable ? `${navItem.href}/${id}` : undefined,
      });
      items.push({ label: subpage });
    } else {
      const last = pathname.split("/").at(-1) ?? "";
      items.push({
        label: DETAIL_LABEL_BY_ROUTE[pathname] ?? labelFor(last) ?? readableSegment(last),
      });
    }
  }

  return items;
}

/* -------------------------------------------------------------------------- */
/*  Sidebar nội dung — dùng shadcn primitives, giữ nguyên style StockFlow     */
/* -------------------------------------------------------------------------- */

/**
 * Nút thu gọn / mở rộng sidebar ở đầu topbar (mẫu layout của shadcn): cùng một chỗ dù sidebar
 * đang mở hay thu gọn, và cũng là nút mở sidebar trên mobile. Phím tắt Ctrl/⌘+B do
 * `SidebarProvider` lo sẵn.
 */
function SidebarCollapseButton() {
  const { state, isMobile, openMobile, toggleSidebar } = useSidebar();
  const open = isMobile ? openMobile : state === "expanded";
  const label = open ? SHELL_TOGGLE_LABELS.collapse : SHELL_TOGGLE_LABELS.expand;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={toggleSidebar}
          className="text-ink-tertiary hover:bg-bg-muted hover:text-ink-primary size-7 shrink-0 rounded-[var(--r-sm)] bg-transparent"
          aria-label={label}
        >
          {open ? <PanelLeftClose className="size-3.5" /> : <PanelLeftOpen className="size-3.5" />}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label} (Ctrl+B)</TooltipContent>
    </Tooltip>
  );
}

interface BackofficeSidebarProps {
  /** Menu đã tính theo hồ sơ công việc (`resolveNav`) — cùng danh sách với breadcrumb. */
  groups: readonly NavGroup[];
  /** Menu of a work profile: all rows at once instead of the drill-down (`SidebarNav`). */
  flat: boolean;
}

function BackofficeSidebar({ groups, flat }: BackofficeSidebarProps) {
  const pathname = usePathname();
  const { state, isMobile } = useSidebar();
  // Folded away, the menu stands outside the window and the Tab key must not walk through it. The rail stays live: it
  // opens the menu again.
  const folded = !isMobile && state === "collapsed";

  const chatBadge = useStaffChatBadge();
  // Chỉ chat có số đếm thật của BE (S22) — không bịa số "cần chú ý" cho module khác.
  const warningCounts = useMemo<Record<string, number>>(
    (): Record<string, number> => (chatBadge > 0 ? { [ADMIN_ROUTES.chat.list]: chatBadge } : {}),
    [chatBadge],
  );
  const activeHref = findActiveNavHref(
    pathname,
    groups.flatMap((group) => group.items),
  );

  return (
    // Thu nhỏ = ẩn hẳn (offcanvas), không còn cột icon — mở lại bằng nút trên topbar / Ctrl+B
    <Sidebar
      collapsible="offcanvas"
      className="border-border-default [&_[data-slot=sidebar-inner]]:bg-sidebar border-r"
    >
      <SidebarHeader inert={folded} className="shrink-0 gap-2 px-2 py-2">
        {/* Logo + tên app ở đầu sidebar */}
        <div className="text-ink-primary flex h-9 items-center gap-2 px-1 text-base font-bold tracking-tight">
          <Logo variant="mark" height={28} decorative />
          {/* "Commerce" nhạt hơn để tên dài không lấn logo — chữ lấy từ BRAND.wordmark */}
          <span className="truncate">
            {BRAND.wordmark.primary}
            {BRAND.wordmark.accent}
            <span className="text-ink-secondary font-medium">{BRAND.wordmark.suffix}</span>
          </span>
        </div>
        {/* Tìm nhanh trang (Ctrl/⌘+K) — chỉ các trang người dùng thấy trong menu */}
        <QuickPageSearch groups={groups} />
      </SidebarHeader>

      {/* Nav: item cha mở/đóng kiểu Vercel. Scrollbar mảnh, không có nút mũi tên — chỉ dùng
          ::-webkit-scrollbar (đặt `scrollbar-width` thì Chrome bỏ qua style webkit và hiện mũi tên) */}
      <SidebarContent
        inert={folded}
        className="[&::-webkit-scrollbar-thumb]:bg-border-strong min-h-0 flex-1 gap-0 overflow-y-auto px-2 py-2 [&::-webkit-scrollbar]:block [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-button]:hidden [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent"
      >
        <SidebarNav
          groups={groups}
          activeHref={activeHref}
          warningCounts={warningCounts}
          flat={flat}
        />
      </SidebarContent>

      <SidebarFooterBar
        inert={folded}
        extra={<NotificationBell side="right" itemAction={notificationItemAction} />}
      />
      {/* Vạch mảnh ở mép phải: rê chuột hiện, bấm để thu gọn / mở rộng */}
      <SidebarRail aria-label={SHELL_TOGGLE_LABELS.rail} title={SHELL_TOGGLE_LABELS.rail} />
    </Sidebar>
  );
}

/* -------------------------------------------------------------------------- */
/*  Shell                                                                    */
/* -------------------------------------------------------------------------- */

/** Notes how the open list is narrowed, for the breadcrumb of the records opened from it (`use-last-list`). */
function LastListTracker({ href }: { href: string }) {
  const search = useSearchParams().toString();
  const visit = useLastListStore((s) => s.visit);
  useEffect(() => visit(href, search), [href, search, visit]);
  return null;
}

export function BackofficeShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const canSeeItem = useCanSeeNavItem();
  const assistantUi = useAssistantUi();
  const { profile, matching } = useWorkProfile();
  const ownMenu = hasOwnMenu(profile);
  const workspaceEntry = useWorkspaceEntry().target;
  // Link "Kho" trỏ thẳng trang đích (kho được gán / Danh mục kho) thay vì qua trang gốc chuyển hướng
  const groups = resolveNav(profile, canSeeItem, matching, assistantUi).map((group) =>
    group.href === ADMIN_ROUTES.warehouseMap.root && workspaceEntry
      ? { ...group, href: workspaceEntry }
      : group,
  );
  const breadcrumbLabels = useBreadcrumbLabelStore((s) => s.labels);
  // Chế độ mở rộng (vd bảng dòng PO) ép sidebar thu gọn; tắt thì về lại trạng thái người dùng chọn.
  // Sidebar điều khiển từ đây: đang mở rộng mà bấm thu/mở (nút, Ctrl/⌘+B) = thoát chế độ mở rộng
  // rồi áp lựa chọn đó — không để nút "chết" và không ngầm đổi trạng thái của người dùng.
  const focusMode = useAppStore((s) => s.focusMode);
  const setFocusMode = useAppStore((s) => s.setFocusMode);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const onSidebarOpenChange = (open: boolean) => {
    if (focusMode) setFocusMode(false);
    setSidebarOpen(open);
  };
  // Nothing to follow while that list is open itself: the shell need not draw again at every filter
  const lastList = useLastListStore((s) => (s.last?.href === pathname ? null : s.last));
  const forgetLastList = useLastListStore((s) => s.forget);
  // Signing out takes the shell away: the next person starts without the filters of the one before
  useEffect(() => forgetLastList, [forgetLastList]);
  const breadcrumbItems = buildBreadcrumbItems(
    pathname,
    canSeeItem,
    (id) => breadcrumbLabels[id],
    assistantUi,
    ownMenu ? NAV_ITEM_LABELS.home : undefined,
  );
  const isMenuPage = navGroupsFor(assistantUi).some((group) =>
    group.items.some((item) => item.href === pathname),
  );
  const sectionTabs = sectionTabsFor(
    groups.flatMap((group) => group.items),
    pathname,
  );

  return (
    <TooltipProvider>
      <SidebarProvider
        open={focusMode ? false : sidebarOpen}
        onOpenChange={onSidebarOpenChange}
        // h-svh + overflow-hidden ghi đè `min-h-svh` của SidebarProvider: chiều cao phải
        // BỊ CHẶN để `overflow-auto` của <main> có hiệu lực, nhờ đó topbar/sidebar đứng yên
        // và chỉ vùng nội dung cuộn. Dùng min-h-* thì cả trang cuộn, topbar trôi theo.
        // In (biên bản bàn giao): bỏ khung cố định chiều cao để in đủ nội dung, ẩn sidebar + topbar
        className="bg-bg-surface h-svh overflow-hidden print:h-auto print:overflow-visible print:[&_[data-slot=sidebar]]:hidden"
        style={
          {
            "--sidebar-width": "240px",
          } as React.CSSProperties
        }
      >
        <BackofficeSidebar groups={groups} flat={ownMenu} />
        {isMenuPage && (
          <Suspense fallback={null}>
            <LastListTracker href={pathname} />
          </Suspense>
        )}

        {/* ================================================================== */}
        {/*  Main area                                                        */}
        {/* ================================================================== */}
        <SidebarInset className="bg-bg-base flex min-h-0 min-w-0 flex-col">
          {/* Topbar */}
          <header className="border-border-default bg-bg-base relative flex h-14 shrink-0 items-center gap-2 border-b px-4 print:hidden">
            <SidebarCollapseButton />
            <div aria-hidden className="bg-border-default mr-1 h-4 w-px shrink-0" />

            {/* Breadcrumb căn giữa topbar (absolute để giữa thật, không lệch theo nút bên trái) */}
            <div className="absolute inset-x-0 mx-auto flex w-fit max-w-[60%] min-w-0 justify-center">
              <nav
                aria-label="Breadcrumb"
                className="text-ink-tertiary flex min-w-0 items-center gap-1.5 text-sm"
              >
                {breadcrumbItems.map((item, index) => (
                  <span
                    key={`${item.label}-${index}`}
                    className="flex min-w-0 items-center gap-1.5"
                  >
                    {index > 0 && <span className="opacity-50">/</span>}
                    {item.render ? (
                      <item.render />
                    ) : item.href ? (
                      <Link
                        href={hrefOfLastList(item.href, lastList)}
                        className="text-ink-secondary hover:text-ink-primary truncate transition-colors"
                      >
                        {item.label}
                      </Link>
                    ) : index < breadcrumbItems.length - 1 ? (
                      <span className="text-ink-secondary truncate">{item.label}</span>
                    ) : (
                      <span className="text-ink-primary truncate font-medium">{item.label}</span>
                    )}
                  </span>
                ))}
              </nav>
            </div>
            {/* Nút hành động chính của trang (`HeaderActions`) ở góc phải topbar */}
            <div id={HEADER_ACTIONS_ID} className="relative ml-auto flex items-center gap-2" />
            {/* Tải lại dữ liệu trang — mép phải topbar, sau nút hành động của trang */}
            <PageReloadButton />
          </header>

          {/* Sibling pages of the open one, when the work profile puts them in one section */}
          {sectionTabs && <SectionTabs {...sectionTabs} />}

          {/* Content. `relative`: the page's visually hidden texts are positioned from this scroll area, not from the shell
              around it, or bringing a field into view also scrolls the shell and pushes the top bar out of sight. */}
          <main className="relative flex-1 overflow-auto p-4 print:overflow-visible print:p-0">
            <NestedTabsProvider value={!!sectionTabs}>{children}</NestedTabsProvider>
          </main>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
