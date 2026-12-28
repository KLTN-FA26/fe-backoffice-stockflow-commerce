/**
 * Hồ sơ công việc (work profile) — bố cục menu và trang "Việc của bạn" chọn theo **quyền đặc trưng** của người đăng nhập
 * (HOP-DONG-API-1 §E1, QUYET-DINH B7), không theo tên vai trò. Chỉ là cách trình bày: mọi mục, nút, số liệu vẫn gate theo
 * mã quyền và BE kiểm lại từng lệnh.
 *
 * Phần nền (F0-FE) chỉ gồm cách chọn hồ sơ để các màn (khách, hợp đồng, tiến độ đơn, hoá đơn…) đặt bộ lọc mặc định
 * giống nhau. Bố cục nhóm menu của từng hồ sơ và `resolveNav` do phần menu bổ sung vào file này.
 */

import {
  Banknote,
  BookOpen,
  Building2,
  Calculator,
  CalendarClock,
  ChartColumn,
  ClipboardList,
  FileBox,
  FileSignature,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  Package,
  PenTool,
  Printer,
  ReceiptText,
  Scale,
  ShieldAlert,
  Tags,
  Truck,
  Undo2,
  UsersRound,
} from "lucide-react";
import { parseAsBoolean, useQueryState } from "nuqs";
import { useMemo } from "react";

import { QUOTE_PERMISSIONS, QUOTE_PRICE_APPROVAL_PERMISSIONS } from "@/constants";
import {
  WORK_PROFILE_GROUP_LABELS,
  WORK_PROFILE_LABELS,
  WORK_PROFILE_SECTION_LABELS,
} from "@/constants/labels-nav";
import { PAYMENT_RECEIPT_PERMISSIONS } from "@/constants/payment";
import { WAREHOUSE_FLOOR_PERMISSIONS } from "@/constants/warehouse-floor";

import { usePermissionChecker } from "@/lib/auth/components/Can";
import { useMyPermissions } from "@/lib/auth/me-permissions";

import type { NavGroup, NavItem } from "./BackofficeShell";
import type { NavSection } from "./nav-sections";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { LucideIcon } from "lucide-react";

export type WorkProfileKey = "sales" | "sales-lead" | "finance" | "warehouse";
/** `all` = "Tất cả chức năng": danh mục `NAV_GROUPS` đầy đủ, bố cục mặc định. */
export type WorkProfileChoice = WorkProfileKey | "all";

/** Thứ tự cố định của các hồ sơ (ô chuyển bố cục liệt kê theo thứ tự này). */
export const WORK_PROFILE_KEYS: readonly WorkProfileKey[] = [
  "sales",
  "sales-lead",
  "finance",
  "warehouse",
];

/**
 * Quyền đặc trưng của từng hồ sơ (§E1): lập báo giá = làm kinh doanh; duyệt giá báo giá = quản lý kinh doanh; lập phiếu
 * thu = kế toán; xem tổng quan sàn kho = nhân viên kho. Một mã quyền đổi vai trò nào giữ nó trên màn Phân quyền là bố cục đi theo, không sửa code.
 */
export const WORK_PROFILE_MARKERS: Record<WorkProfileKey, PermissionCode> = {
  sales: QUOTE_PERMISSIONS.create,
  "sales-lead": QUOTE_PRICE_APPROVAL_PERMISSIONS.approve,
  finance: PAYMENT_RECEIPT_PERMISSIONS.create,
  warehouse: WAREHOUSE_FLOOR_PERMISSIONS.viewPage,
};

/** Các hồ sơ mà người dùng giữ quyền đặc trưng, theo `WORK_PROFILE_KEYS`. */
export function matchingWorkProfiles(can: (code: PermissionCode) => boolean): WorkProfileKey[] {
  return WORK_PROFILE_KEYS.filter((key) => can(WORK_PROFILE_MARKERS[key]));
}

/** Hồ sơ đang dùng (§E1): đúng một hồ sơ khớp → hồ sơ đó; không khớp hoặc khớp nhiều → `all` (menu đầy đủ). */
export function resolveWorkProfile(matching: readonly WorkProfileKey[]): WorkProfileChoice {
  return matching.length === 1 ? matching[0] : "all";
}

export interface WorkProfileState {
  /** Hồ sơ đang dùng; `undefined` khi quyền chưa tải xong — chưa đặt bộ lọc mặc định để khỏi nháy. */
  profile: WorkProfileChoice | undefined;
  /** Các hồ sơ người dùng khớp. */
  matching: readonly WorkProfileKey[];
}

/** Hồ sơ công việc của người đang đăng nhập — dùng chung cho sidebar, trang "Việc của bạn" và bộ lọc mặc định. */
export function useWorkProfile(): WorkProfileState {
  const { isSuccess } = useMyPermissions();
  const can = usePermissionChecker();
  const matching = useMemo(() => (isSuccess ? matchingWorkProfiles(can) : []), [can, isSuccess]);
  return { profile: isSuccess ? resolveWorkProfile(matching) : undefined, matching };
}

/* ── Bố cục menu theo hồ sơ (§E1) ───────────────────────────────────────────────────────────────────────── */

/**
 * Một mục của nhóm: id ổn định trong danh mục `NAV_GROUPS`. Tên trang luôn là tên trong danh mục — một trang chỉ có một
 * tên ở mọi hồ sơ, để hai vai nói về cùng một trang bằng cùng một chữ; tên cũ vẫn tìm được (`NAV_ITEM_KEYWORDS`).
 */
export interface WorkProfileEntry {
  id: string;
  /** Own icon of the row: two rows of one menu never carry the same picture. Absent → the icon of the catalogue. */
  icon?: LucideIcon;
  /** Pages that share a sidebar row and a tab strip (`nav-sections.ts`). */
  section?: NavSection;
}

export interface WorkProfileGroup {
  /** Tên nhóm — không trùng trong một hồ sơ (key và id panel của `SidebarNav`). */
  title: string;
  icon: LucideIcon;
  entries: readonly WorkProfileEntry[];
}

export interface WorkProfile {
  key: WorkProfileKey;
  label: string;
  marker: PermissionCode;
  /** Nhóm theo thứ tự hiện trên menu. */
  groups: readonly WorkProfileGroup[];
  /**
   * Mục người dùng vẫn giữ quyền (trang mở từ chứng từ khác) nhưng không thuộc công việc của hồ sơ: không lên menu,
   * không vào "Khác". Chỉ áp khi người dùng khớp đúng hồ sơ này — khớp nhiều hồ sơ thì mục vào "Khác" (QUYET-DINH B7).
   * Trang vẫn mở được bằng đường dẫn — quyền thật do BE quyết định.
   */
  hidden: readonly string[];
}

const G = WORK_PROFILE_GROUP_LABELS;

const S = WORK_PROFILE_SECTION_LABELS;

/** Pages of a group that read as one line of work: one row in the menu, tabs at the top of each of them. */
interface SectionEntry {
  section: NavSection;
  ids: readonly string[];
}

function section(
  id: keyof typeof WORK_PROFILE_SECTION_LABELS,
  icon: LucideIcon,
  ids: readonly string[],
): SectionEntry {
  return { section: { id, label: S[id], icon }, ids };
}

function group(
  title: string,
  icon: LucideIcon,
  entries: readonly (string | WorkProfileEntry | SectionEntry)[],
): WorkProfileGroup {
  return {
    title,
    icon,
    entries: entries.flatMap((entry): WorkProfileEntry[] => {
      if (typeof entry === "string") return [{ id: entry }];
      if ("ids" in entry) return entry.ids.map((id) => ({ id, section: entry.section }));
      return [entry];
    }),
  };
}

/** Module 12 set-up of printing: Sales and their manager look it up, one row for the five pages. */
const PRINT_CONFIG = section("printConfig", Printer, [
  "print-methods",
  "print-product-types",
  "print-materials",
  "print-rules",
  "print-history",
]);

/** What comes before a quote, in the order it happens: the customer asks, the design is looked at, the price is asked. */
const PRE_QUOTE = section("preQuote", PenTool, [
  "design-quote-requests",
  "design-sales-review",
  "pricing-requests",
]);

/**
 * Bảng §E1 — nhóm, thứ tự và mục ẩn của từng hồ sơ. Hai điều giữ cho menu dễ dùng: cả menu nằm trọn trong màn hình cao 768
 * (tối đa 15 hàng) nên không phải cuộn, và một khu tối đa năm tab.
 */
export const WORK_PROFILES: Record<WorkProfileKey, WorkProfile> = {
  sales: {
    key: "sales",
    label: WORK_PROFILE_LABELS.sales,
    marker: WORK_PROFILE_MARKERS.sales,
    groups: [
      group(G.startDay, LayoutDashboard, ["home", "chat", "chat-requests"]),
      group(G.selling, FileSignature, [
        section("customers", Building2, ["customers", "customer-skus", "leads", "covers"]),
        PRE_QUOTE,
        "quotes",
        "contracts",
        section("orders", ClipboardList, [
          "orders-sales",
          "order-progress",
          "delivery-failures",
          "shortfall-cards",
        ]),
        section("afterSale", Undo2, ["cancellations", "returns", "refunds"]),
      ]),
      group(G.customerMoney, Banknote, [
        section("debtInvoices", Banknote, ["installments", "receivables", "einvoices"]),
        section("creditLimit", ShieldAlert, ["credit-requests", "credit-holds"]),
      ]),
      group(G.lookup, BookOpen, [
        section("productsPrices", Package, [
          "products",
          "variants",
          "standard-prices",
          "plate-prices",
        ]),
        PRINT_CONFIG,
        "lot-trace",
        "canned-responses",
      ]),
    ],
    // Sale theo dõi sản xuất ở "Tiến độ đơn của khách"; trang "Đơn sản xuất" (tab Cần lập / Tiến độ / Tất cả) là của
    // Điều phối sản xuất — không vào menu Sale (lịch sản xuất cũ đã gộp vào đó, develop #348)
    // Phí giao lại phải hoàn (D58 §2.L) là việc của Kế toán — Sale theo dõi ở "Hoàn tiền"
    hidden: ["attributes", "production-orders", "production-sample-queue", "redelivery-refunds"],
  },
  "sales-lead": {
    key: "sales-lead",
    label: WORK_PROFILE_LABELS["sales-lead"],
    marker: WORK_PROFILE_MARKERS["sales-lead"],
    groups: [
      group(G.startDay, LayoutDashboard, ["home", "chat", "chat-requests"]),
      // Same order as the Sales menu: the manager reads the same work, and stands in for a Sale who is away
      group(G.selling, FileSignature, [
        section("customers", Building2, ["customers", "customer-skus"]),
        section("assignment", UsersRound, [
          "assignment",
          "leads",
          "owner-change-requests",
          "covers",
        ]),
        PRE_QUOTE,
        "quotes",
        "contracts",
        section("orders", ClipboardList, [
          "orders-sales",
          "order-progress",
          "delivery-failures",
          // Công tắc ghép đơn trên xe (bảng giá vận chuyển theo khoảng cách đã bỏ, 18/12)
          "freight-settings",
        ]),
      ]),
      group(G.productsPricing, Package, [
        // Đợt báo giá theo giá vốn: QLKD đặt chính sách biên và giá khuôn, xem giá vốn và bộ khuôn
        section("priceSetup", Tags, [
          "cost-sheets",
          "margin-policy",
          "standard-prices",
          "plate-prices",
          "plate-sets",
        ]),
        section("products", Package, [
          "products",
          "variants",
          "taxonomy",
          "attributes",
          // Nền, hình và mẫu chữ của studio (docs 12 §4.13)
          "design-library",
        ]),
        PRINT_CONFIG,
      ]),
      group(G.reportsLookup, ChartColumn, [
        // Màn tài chính của Kế toán: QLKD cũng xem (`reporting-finance`, V20270325000400, quyết định 05/12)
        section("reports", ChartColumn, [
          "margin-report",
          "finance-overview",
          "contract-payments",
          "stock-summary",
          "chat-reports",
        ]),
        section("customerMoney", Banknote, [
          "receivables",
          "installments",
          "credit-requests",
          "refunds",
          "einvoices",
        ]),
        "canned-responses",
      ]),
    ],
    // KE-HOACH §3.2: Đơn sản xuất thành tab tra cứu (mở từ đơn / tiến độ), không là mục riêng
    hidden: [
      "production-orders",
      "production-sample-queue",
      "workshops",
      "warehouse-capacity",
      "redelivery-refunds",
    ],
  },
  finance: {
    key: "finance",
    label: WORK_PROFILE_LABELS.finance,
    marker: WORK_PROFILE_MARKERS.finance,
    groups: [
      // CHAT-HOP-DONG D4: Kế toán trả lời câu hỏi nội bộ của Sale (không đọc hội thoại)
      group(G.startDay, LayoutDashboard, ["home", "chat-requests"]),
      group(G.collections, Landmark, [
        section("bankReceipts", Landmark, ["bank-transactions", "payment-receipts", "bank-ledger"]),
        // One page today; the assistant's "Cần thu" joins it as a tab when its flag is on
        section("installments", CalendarClock, ["installments"]),
        { id: "receivables", icon: Banknote },
        section("creditApproval", ShieldAlert, [
          "credit-holds",
          "credit-requests",
          "payment-schedule-queue",
        ]),
      ]),
      group(G.invoicesRefunds, ReceiptText, [
        section("invoices", ReceiptText, [
          "einvoices",
          "einvoice-register",
          "tax-rates",
          "einvoice-settings",
        ]),
        section("returnsRefunds", Undo2, ["returns", "refunds", "redelivery-refunds"]),
        section("feesToEnter", Truck, ["redelivery-fees", "address-surcharges"]),
      ]),
      // Kế toán nhập giá vốn (C1, C4, C5): `sales-cost-sheets:CREATE`; chính sách biên chỉ xem (seed V20270420000400)
      group(G.pricing, Tags, [
        section("pricingRequests", Calculator, ["pricing-requests", "pricing-routes"]),
        section("costs", Tags, ["cost-sheets", "plate-sets", "plate-prices", "margin-policy"]),
      ]),
      group(G.reconcile, Scale, [
        section("records", Building2, ["customers", "contracts", "orders"]),
        section("warehouseDocuments", FileBox, ["receipts", "return-receipts", "adjustments"]),
        section("reports", ChartColumn, [
          "finance-overview",
          "contract-payments",
          "stock-summary",
          "margin-report",
        ]),
      ]),
    ],
    hidden: ["delivery-failures"],
  },
  // Kho: menu giữ bố cục danh mục (`groups` rỗng); hồ sơ chỉ quyết định trang chủ là tổng quan sàn kho (#364)
  warehouse: {
    key: "warehouse",
    label: WORK_PROFILE_LABELS.warehouse,
    marker: WORK_PROFILE_MARKERS.warehouse,
    groups: [],
    hidden: [],
  },
};

/**
 * Mục trợ lý AI trong hồ sơ công việc (kế hoạch v2 FE-2): khai RIÊNG, không nằm trong `WORK_PROFILES`, vì mục trợ lý chỉ
 * có trong danh mục khi bật cờ `ASSISTANT_UI` (`navGroupsFor`). Chèn bằng `workProfilesFor(true)`.
 */
export const ASSISTANT_PROFILE_ENTRIES: readonly {
  profile: WorkProfileKey;
  groupTitle: string;
  afterId: string;
  entry: WorkProfileEntry;
}[] = [
  // Kế toán: "Cần thu" ngay sau "Đợt thanh toán"
  {
    profile: "finance",
    groupTitle: G.collections,
    afterId: "installments",
    entry: { id: "assistant-collections" },
  },
  // Kinh doanh (quyết định 5 của chủ dự án; kế hoạch gốc "Kế toán, Sales"): nhóm tiền của khách, sau "Đợt thanh toán".
  // Mục gate `payment-installments:READ` như mọi nơi — ai có quyền do BE cấp; BE lọc theo phạm vi (`OWN`) và kiểm lại.
  {
    profile: "sales",
    groupTitle: G.customerMoney,
    afterId: "installments",
    entry: { id: "assistant-collections" },
  },
];

/** Hồ sơ công việc theo cờ trợ lý: tắt → đúng `WORK_PROFILES`; bật → chèn `ASSISTANT_PROFILE_ENTRIES`. Hàm thuần. */
export function workProfilesFor(assistantUi: boolean): Record<WorkProfileKey, WorkProfile> {
  if (!assistantUi) return WORK_PROFILES;
  const result = { ...WORK_PROFILES };
  for (const { profile, groupTitle, afterId, entry } of ASSISTANT_PROFILE_ENTRIES) {
    const current = result[profile];
    result[profile] = {
      ...current,
      groups: current.groups.map((profileGroup) => {
        if (profileGroup.title !== groupTitle) return profileGroup;
        const entries = [...profileGroup.entries];
        const after = entries.findIndex((e) => e.id === afterId);
        // It joins the section of the page it stands behind
        const placed = { ...entry, section: entries[after]?.section };
        entries.splice(after === -1 ? entries.length : after + 1, 0, placed);
        return { ...profileGroup, entries };
      }),
    };
  }
  return result;
}

/** The profile lays out the menu itself (Sales, Sales manager, Accountant); `all` and the warehouse keep the catalogue. */
export function hasOwnMenu(choice: WorkProfileChoice | undefined): boolean {
  return !!choice && choice !== "all" && WORK_PROFILES[choice].groups.length > 0;
}

/**
 * Menu của hồ sơ (§E1) tính từ danh mục `catalogue` (`NAV_GROUPS`). `all`, quyền chưa tải, hoặc hồ sơ không khai nhóm
 * riêng (Kho) → bố cục danh mục.
 * Hồ sơ → nhóm của hồ sơ theo thứ tự, bỏ mục người dùng không thấy; mọi mục thấy được mà hồ sơ không liệt kê
 * cũng không ẩn vào nhóm cuối "Khác", nên người nhiều vai trò không mất trang nào. Nhóm rỗng thì bỏ; mỗi mục xuất hiện
 * tối đa một lần. `canSeeItem` vẫn quyết định từng mục (UI-only — BE kiểm lại mọi lệnh).
 *
 * `matching` = các hồ sơ người dùng khớp. `hidden` của hồ sơ chỉ áp khi khớp đúng MỘT hồ sơ: người nhiều vai trò
 * (hay System Admin) thấy đủ mọi mục (QUYET-DINH B7), mục hồ sơ ẩn vào "Khác" như mục không liệt kê. Mục chưa xếp thuộc
 * nhóm danh mục có màn con / trang riêng (`panel` / `href`, vd "Kho" → `WarehouseNavPanel`) giữ nguyên nhóm đó, đặt sau
 * "Khác", để trang theo kho không mất điều hướng của panel.
 */
export function resolveProfileNav(
  catalogue: readonly NavGroup[],
  choice: WorkProfileChoice | undefined,
  canSeeItem: (item: NavItem) => boolean,
  matching: readonly WorkProfileKey[] = [],
  /** Bố cục hồ sơ — `workProfilesFor(assistantUi)`; mặc định `WORK_PROFILES` (như trước khi có trợ lý). */
  profiles: Readonly<Record<WorkProfileKey, WorkProfile>> = WORK_PROFILES,
): NavGroup[] {
  // Hồ sơ không khai nhóm riêng (Kho) dùng bố cục danh mục như "Tất cả chức năng"
  if (!choice || choice === "all" || profiles[choice].groups.length === 0) {
    return catalogue
      .map((navGroup) => ({ ...navGroup, items: navGroup.items.filter(canSeeItem) }))
      .filter((navGroup) => navGroup.items.length > 0);
  }
  const profile = profiles[choice];
  const items = catalogue.flatMap((navGroup) => navGroup.items);
  const byId = new Map(items.map((item) => [item.id, item]));
  const placed = new Set<string>(matching.length > 1 ? [] : profile.hidden);
  const groups: NavGroup[] = profile.groups.map((profileGroup) => ({
    title: profileGroup.title,
    icon: profileGroup.icon,
    items: profileGroup.entries.flatMap((entry) => {
      const item = byId.get(entry.id);
      if (!item || placed.has(entry.id) || !canSeeItem(item)) return [];
      placed.add(entry.id);
      return [{ ...item, icon: entry.icon ?? item.icon, section: entry.section }];
    }),
  }));
  const rest = (navGroup: NavGroup) =>
    navGroup.items.filter((item) => !placed.has(item.id) && canSeeItem(item));
  const keepsGroup = (navGroup: NavGroup) => !!navGroup.panel || !!navGroup.href;
  groups.push({
    title: G.other,
    icon: LayoutGrid,
    items: catalogue.filter((navGroup) => !keepsGroup(navGroup)).flatMap(rest),
  });
  for (const navGroup of catalogue.filter(keepsGroup)) {
    groups.push({ ...navGroup, items: rest(navGroup) });
  }
  return groups.filter((navGroup) => navGroup.items.length > 0);
}

/* ── Lọc "Khách của tôi" mặc định theo hồ sơ (§E4, §E5, §E11) ─────────────────────────────────────────────────── */

/**
 * Whether customers can be assigned to the viewer. Only Sales staff look after them, so "Khách của tôi" is always empty for
 * the sales manager, the accountant and the warehouse. Someone with several profiles, or none, may be one of them.
 */
export function looksAfterCustomers(profile: WorkProfileChoice | undefined): boolean {
  return profile === "sales" || profile === "all";
}

export interface ResponsibleToMeFilter {
  /** Giá trị đang áp; `undefined` khi quyền chưa tải và URL chưa nói gì — danh sách chờ, không tải "tất cả" rồi nháy. */
  value: boolean | undefined;
  /**
   * Đang ở mặc định của hồ sơ (Kinh doanh: bật; hồ sơ khác: tắt). Mặc định KHÔNG phải bộ lọc người dùng chọn: không làm
   * rỗng thành "Không tìm thấy kết quả", không bật thanh "Cấu hình / Đặt lại" (KE-HOACH §2.4, R6 B1).
   */
  isDefault: boolean;
  /** Đổi lọc. Lệch mặc định của hồ sơ thì ghi rõ lên URL (để mặc định không bật lại); trùng mặc định thì bỏ khỏi URL. */
  set: (next: boolean) => void;
  /** "Bỏ bộ lọc" / "Đặt lại": về mặc định của hồ sơ (Sale: bật lại "Khách của tôi"), không bao giờ vượt qua nó. */
  reset: () => void;
}

/**
 * Gộp cờ trên URL (`null` = không có) với mặc định theo hồ sơ (`undefined` = chưa biết). Chưa biết mặc định thì coi giá
 * trị đang áp là mặc định (chưa có gì để "Đặt lại").
 */
export function resolveResponsibleToMe(
  fromUrl: boolean | null,
  profileDefault: boolean | undefined,
): Pick<ResponsibleToMeFilter, "value" | "isDefault"> {
  const value = fromUrl ?? profileDefault;
  return { value, isDefault: profileDefault === undefined || value === profileDefault };
}

/**
 * Cờ URL `responsibleToMe` của một danh sách (nuqs, gửi BE `responsibleToMe=true` — Q-1..Q-10). URL thắng; URL không có
 * thì mặc định bật cho hồ sơ Kinh doanh, tắt cho hồ sơ khác. UI-only — BE tự lọc theo khách phụ trách / lo thay.
 */
export function useResponsibleToMeFilter(options?: {
  /**
   * Mặc định của hồ sơ Kinh doanh RIÊNG cho trang này (mặc định `true`, như mọi trang). `false`: trang mở ra thấy tất
   * cả, kể cả Kinh doanh (hộp yêu cầu báo giá thiết kế). Hồ sơ khác luôn tắt; trang không truyền thì không đổi.
   */
  defaultForSales?: boolean;
}): ResponsibleToMeFilter {
  const { profile } = useWorkProfile();
  const [flag, setFlag] = useQueryState("responsibleToMe", parseAsBoolean);
  const profileDefault =
    profile === undefined ? undefined : profile === "sales" && (options?.defaultForSales ?? true);
  return {
    ...resolveResponsibleToMe(flag, profileDefault),
    set: (next) => void setFlag(next === profileDefault ? null : next),
    reset: () => void setFlag(null),
  };
}
