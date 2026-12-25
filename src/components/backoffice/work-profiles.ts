/**
 * Hồ sơ công việc (work profile) — bố cục menu và trang "Việc của bạn" chọn theo **quyền đặc trưng** của người đăng nhập
 * (HOP-DONG-API-1 §E1, QUYET-DINH B7), không theo tên vai trò. Chỉ là cách trình bày: mọi mục, nút, số liệu vẫn gate theo
 * mã quyền và BE kiểm lại từng lệnh.
 *
 * Phần nền (F0-FE) chỉ gồm cách chọn hồ sơ để các màn (khách, hợp đồng, tiến độ đơn, hoá đơn…) đặt bộ lọc mặc định
 * giống nhau. Bố cục nhóm menu của từng hồ sơ và `resolveNav` do phần menu bổ sung vào file này.
 */

import {
  Activity,
  Archive,
  Banknote,
  BookOpen,
  Building2,
  ChartColumn,
  ClipboardCheck,
  ClipboardList,
  FileBox,
  FileSignature,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  MessagesSquare,
  Package,
  ReceiptText,
  Scale,
  ShieldAlert,
  Tags,
  Undo2,
} from "lucide-react";
import { parseAsBoolean, useQueryState } from "nuqs";
import { useMemo } from "react";

import { QUOTE_PERMISSIONS, QUOTE_PRICE_APPROVAL_PERMISSIONS } from "@/constants";
import {
  WORK_PROFILE_GROUP_LABELS,
  WORK_PROFILE_ITEM_LABELS,
  WORK_PROFILE_LABELS,
} from "@/constants/labels-nav";
import { PAYMENT_RECEIPT_PERMISSIONS } from "@/constants/payment";
import { WAREHOUSE_FLOOR_PERMISSIONS } from "@/constants/warehouse-floor";

import { usePermissionChecker } from "@/lib/auth/components/Can";
import { useMyPermissions } from "@/lib/auth/me-permissions";

import type { NavGroup, NavItem } from "./BackofficeShell";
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

/** Một mục của nhóm: id ổn định trong danh mục `NAV_GROUPS`, nhãn riêng của hồ sơ nếu có. */
export interface WorkProfileEntry {
  id: string;
  label?: string;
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

/** Nhóm của hồ sơ `key`: nhãn riêng lấy từ `WORK_PROFILE_ITEM_LABELS[key]` (một nguồn cho menu, tìm trang, breadcrumb). */
function group(
  key: WorkProfileKey,
  title: string,
  icon: LucideIcon,
  ids: readonly string[],
): WorkProfileGroup {
  const overrides: Readonly<Record<string, string>> = WORK_PROFILE_ITEM_LABELS[key];
  return { title, icon, entries: ids.map((id) => ({ id, label: overrides[id] })) };
}

/** Bảng §E1 — nhóm, thứ tự, nhãn riêng và mục ẩn của từng hồ sơ. */
export const WORK_PROFILES: Record<WorkProfileKey, WorkProfile> = {
  sales: {
    key: "sales",
    label: WORK_PROFILE_LABELS.sales,
    marker: WORK_PROFILE_MARKERS.sales,
    groups: [
      group("sales", G.startDay, LayoutDashboard, ["home"]),
      group("sales", G.customerCare, MessagesSquare, [
        "chat",
        "chat-requests",
        "customers",
        "leads",
      ]),
      group("sales", G.selling, FileSignature, [
        // Design round: Sales look at a customer's submitted designs before the coordinator does
        "design-sales-review",
        "design-quote-requests",
        "pricing-requests",
        "quotes",
        "contracts",
        "orders-sales",
      ]),
      group("sales", G.followUp, Activity, ["order-progress"]),
      group("sales", G.afterSales, Undo2, ["cancellations", "delivery-failures", "returns"]),
      group("sales", G.customerMoney, Banknote, [
        "installments",
        "receivables",
        "credit-requests",
        "credit-holds",
        "refunds",
        "einvoices",
      ]),
      group("sales", G.lookupTools, BookOpen, [
        "products",
        "variants",
        "standard-prices",
        "plate-prices",
        "lot-trace",
        "canned-responses",
        "covers",
      ]),
    ],
    // Sale theo dõi sản xuất ở "Tiến độ đơn của khách"; trang "Đơn sản xuất" (tab Cần lập / Tiến độ / Tất cả) là của
    // Điều phối sản xuất — không vào menu Sale (lịch sản xuất cũ đã gộp vào đó, develop #348)
    // Phí giao lại phải hoàn (D58 §2.L) là việc Kế toán hoàn tay — Sale theo dõi ở "Tiến độ hoàn tiền"
    hidden: ["attributes", "production-orders", "production-sample-queue", "redelivery-refunds"],
  },
  "sales-lead": {
    key: "sales-lead",
    label: WORK_PROFILE_LABELS["sales-lead"],
    marker: WORK_PROFILE_MARKERS["sales-lead"],
    groups: [
      group("sales-lead", G.startDay, LayoutDashboard, ["home"]),
      group("sales-lead", G.approveCoordinate, ClipboardCheck, [
        "quotes",
        "contracts",
        "assignment",
        "leads",
        "owner-change-requests",
        "covers",
      ]),
      group("sales-lead", G.customersQuality, Building2, [
        "customers",
        "chat",
        "chat-requests",
        "chat-reports",
        "canned-responses",
      ]),
      group("sales-lead", G.business, ClipboardList, [
        "orders-sales",
        "design-sales-review",
        "design-quote-requests",
        "pricing-requests",
        "order-progress",
        "delivery-failures",
      ]),
      group("sales-lead", G.productsPricing, Package, [
        "products",
        "variants",
        "taxonomy",
        "attributes",
        // Nền và hình của studio (docs 12 §4.13)
        "design-library",
        "standard-prices",
        // Đợt báo giá theo giá vốn: QLKD đặt chính sách biên và giá khuôn, xem giá vốn và bộ khuôn
        "margin-policy",
        "plate-prices",
        "cost-sheets",
        "plate-sets",
        // Công tắc ghép đơn (bảng giá vận chuyển theo khoảng cách đã bỏ, 18/12)
        "freight-settings",
      ]),
      group("sales-lead", G.reportsReconcile, ChartColumn, [
        "margin-report",
        "receivables",
        // Màn tài chính của Kế toán: QLKD cũng xem (`reporting-finance`, V20270325000400, quyết định 05/12)
        "finance-overview",
        "contract-payments",
        "stock-summary",
      ]),
      group("sales-lead", G.rareLookup, Archive, [
        "installments",
        "credit-requests",
        "refunds",
        "einvoices",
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
      group("finance", G.startDay, LayoutDashboard, ["home", "chat-requests"]),
      group("finance", G.collections, Landmark, [
        "bank-transactions",
        "installments",
        "payment-receipts",
        "receivables",
        "bank-ledger",
      ]),
      group("finance", G.creditApproval, ShieldAlert, [
        "credit-holds",
        "credit-requests",
        "payment-schedule-queue",
      ]),
      group("finance", G.invoicesRefunds, ReceiptText, [
        "einvoices",
        "einvoice-register",
        "einvoice-settings",
        "tax-rates",
        "refunds",
        "redelivery-refunds",
        "redelivery-fees",
        "address-surcharges",
        "returns",
      ]),
      group("finance", G.reconcile, Scale, ["customers", "contracts", "orders"]),
      group("finance", G.warehouseDocuments, FileBox, [
        "receipts",
        "return-receipts",
        "adjustments",
      ]),
      // Kế toán nhập giá vốn (C1, C4, C5): `sales-cost-sheets:CREATE`; chính sách biên chỉ xem (seed V20270420000400)
      group("finance", G.costing, Tags, [
        "pricing-requests",
        "pricing-routes",
        "cost-sheets",
        "margin-policy",
        "plate-prices",
        "plate-sets",
      ]),
      group("finance", G.reports, ChartColumn, [
        "finance-overview",
        "contract-payments",
        "stock-summary",
        "margin-report",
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
        entries.splice(after === -1 ? entries.length : after + 1, 0, entry);
        return { ...profileGroup, entries };
      }),
    };
  }
  return result;
}

/** Nhãn của mục trong hồ sơ đang dùng: nhãn riêng nếu hồ sơ đổi tên, không thì nhãn danh mục. */
export function navItemLabel(choice: WorkProfileChoice | undefined, item: NavItem): string {
  if (!choice || choice === "all") return item.label;
  const overrides: Readonly<Record<string, string>> = WORK_PROFILE_ITEM_LABELS[choice];
  return overrides[item.id] ?? item.label;
}

/**
 * Menu của hồ sơ (§E1) tính từ danh mục `catalogue` (`NAV_GROUPS`). `all`, quyền chưa tải, hoặc hồ sơ không khai nhóm
 * riêng (Kho) → bố cục danh mục.
 * Hồ sơ → nhóm của hồ sơ theo thứ tự, nhãn riêng, bỏ mục người dùng không thấy; mọi mục thấy được mà hồ sơ không liệt kê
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
      return [{ ...item, label: entry.label ?? item.label }];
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
