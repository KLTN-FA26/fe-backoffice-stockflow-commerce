/**
 * Sidebar chia tab theo nhóm chức năng và module của docs (docs 00 §3 "Bản đồ module"):
 * mỗi trang nằm ở nhóm của module sở hữu nó, không gom chung một nhóm "Thực hiện đơn".
 */
// Trợ lý AI: danh mục theo cờ `ASSISTANT_UI` (mục trợ lý không nằm trong `NAV_GROUPS`)

import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

import { ADMIN_ROUTES, NAV_GROUP_LABELS, PRODUCTION_LABELS, UI_LABELS } from "@/constants";
import { ASSISTANT_PERMISSIONS, ASSISTANT_ROUTES } from "@/constants/assistant";
import { BANK_TRANSACTION_ROUTES } from "@/constants/bank-transaction";
import { CONTRACT_ESIGN_PATHS } from "@/constants/contract-esign";
import { CREDIT_REQUEST_ROUTES } from "@/constants/credit-request";
import { EINVOICE_ROUTES } from "@/constants/einvoice";
import { INVENTORY_ROUTES } from "@/constants/inventory";
import { PAYMENT_LABELS } from "@/constants/labels-payment";
import { PAYMENT_ROUTES } from "@/constants/payment";
import { RETURN_ROUTES } from "@/constants/returns";
import { SALES_ROUTES } from "@/constants/sales-owner";

import { ASSISTANT_NAV_ENTRIES, navGroupsFor, visibleNavGroups } from "./BackofficeShell";
import { NAV_GROUPS, navItemVisibility } from "./BackofficeShell";

const hrefsOf = (title: string) =>
  NAV_GROUPS.find((group) => group.title === title)?.items.map((item) => item.href);

describe("NAV_GROUPS — chia tab theo docs 00 §3", () => {
  it("thứ tự nhóm theo luồng end-to-end: sản phẩm → khách → thiết kế → bán → sản xuất → kho → giao → thu tiền", () => {
    expect(NAV_GROUPS.map((group) => group.title)).toEqual([
      NAV_GROUP_LABELS.overview,
      NAV_GROUP_LABELS.product,
      NAV_GROUP_LABELS.crm,
      NAV_GROUP_LABELS.design,
      NAV_GROUP_LABELS.sales,
      NAV_GROUP_LABELS.order,
      PRODUCTION_LABELS.navGroup,
      NAV_GROUP_LABELS.receiving,
      UI_LABELS.warehouseMap.workspace.navGroup,
      NAV_GROUP_LABELS.inventory,
      NAV_GROUP_LABELS.shipping,
      PAYMENT_LABELS.navGroup,
      NAV_GROUP_LABELS.system,
    ]);
  });

  it("Tổng quan chỉ có trang chủ", () => {
    expect(hrefsOf(NAV_GROUP_LABELS.overview)).toEqual([ADMIN_ROUTES.home]);
  });

  it("Sản phẩm (01): khai báo danh mục, thuộc tính trước → sản phẩm → quy cách của mọi sản phẩm", () => {
    expect(hrefsOf(NAV_GROUP_LABELS.product)).toEqual([
      ADMIN_ROUTES.taxonomy.list,
      ADMIN_ROUTES.attributes,
      ADMIN_ROUTES.products.list,
      ADMIN_ROUTES.variants,
      // SKU riêng của khách vẽ trên quy cách (docs 01 §4.8, chốt lại 2026-12-28)
      ADMIN_ROUTES.customerSkus.list,
      // Cấu hình in (FE-02 §B1) thuộc module sản phẩm (`product-print-methods`)
      ADMIN_ROUTES.printMethods.list,
      ADMIN_ROUTES.printProductTypes,
      // Chất liệu in: dữ liệu, không viết cứng (chốt 2026-12-20)
      ADMIN_ROUTES.printMaterials,
      ADMIN_ROUTES.printRules,
      ADMIN_ROUTES.printHistory,
    ]);
  });

  it("Thiết kế (12) tách khỏi Bán hàng; yêu cầu báo giá chỉ còn theo dự án (BE PR #560), một mục", () => {
    expect(hrefsOf(NAV_GROUP_LABELS.design)).toEqual([
      // Luồng duyệt: Sale xem trước → Điều phối duyệt kỹ thuật (FE-01 §3.1)
      ADMIN_ROUTES.designSalesReviews.list,
      ADMIN_ROUTES.designReviewRounds.list,
      ADMIN_ROUTES.designProjectQuoteRequests.list,
      // Nền và hình của studio (docs 12 §4.13)
      ADMIN_ROUTES.designLibrary.list,
    ]);
    expect(ADMIN_ROUTES.designProjectQuoteRequests.list).toBe(
      "/admin/design-project-quote-requests",
    );
  });

  it("Khách hàng (CRM) gom khách (18), Sale phụ trách khách và chat (16): khách tiềm năng trước khách hàng", () => {
    expect(hrefsOf(NAV_GROUP_LABELS.crm)).toEqual([
      SALES_ROUTES.leads,
      ADMIN_ROUTES.customers.list,
      // Sale phụ trách khách (sales-owner, hợp đồng "FE screens"): phân công, lịch thay, yêu cầu đổi Sale
      SALES_ROUTES.assignment,
      SALES_ROUTES.covers,
      SALES_ROUTES.ownerChangeRequests,
      ADMIN_ROUTES.chat.list,
      // CHAT-HOP-DONG D4: câu hỏi nội bộ (gate chat-internal-requests:VIEW_PAGE)
      ADMIN_ROUTES.chat.requests.list,
      ADMIN_ROUTES.chat.canned,
      ADMIN_ROUTES.chat.agentsReport,
    ]);
  });

  it("Bán hàng theo luồng: giá vốn & yêu cầu xin giá → báo giá → hợp đồng → đơn → chính sách biên, báo cáo biên", () => {
    expect(hrefsOf(NAV_GROUP_LABELS.sales)).toEqual([
      // Đợt báo giá theo giá vốn (BE PR #680): bảng giá khách bỏ, giá vốn và yêu cầu giá vốn thay
      ADMIN_ROUTES.costSheets.list,
      ADMIN_ROUTES.pricingRequests.list,
      ADMIN_ROUTES.quotes.list,
      CONTRACT_ESIGN_PATHS.route,
      // L-6: người làm báo giá thấy "Đơn hàng" ở đây (bản ở nhóm Đơn hàng ẩn với họ — `unlessPermission`)
      ADMIN_ROUTES.orders.list,
      // Chính sách biên thay "Cài đặt giá"; bảng giá khuôn cạnh nó; báo cáo biên ở nhóm Bán hàng (F6)
      ADMIN_ROUTES.marginPolicy,
      ADMIN_ROUTES.platePrices,
      ADMIN_ROUTES.reports.margins,
      ADMIN_ROUTES.freightSettings,
    ]);
    expect(ADMIN_ROUTES.costSheets.list).toBe("/admin/cost-sheets");
    expect(ADMIN_ROUTES.pricingRequests.list).toBe("/admin/sales/pricing-requests");
    expect(ADMIN_ROUTES.marginPolicy).toBe("/admin/margin-policy");
    expect(ADMIN_ROUTES.platePrices).toBe("/admin/plate-prices");
    expect(ADMIN_ROUTES.reports.margins).toBe("/admin/reports/margins");
  });

  it("Đơn hàng (17) chỉ còn việc của đơn — không lẫn vận chuyển hay công nợ", () => {
    expect(hrefsOf(NAV_GROUP_LABELS.order)).toEqual([
      ADMIN_ROUTES.orders.list,
      ADMIN_ROUTES.orders.cancellationRequests,
      ADMIN_ROUTES.orders.deliveryFailures,
      // Thẻ giao thiếu chờ Sale (docs 17 §4.16) — chỉ người lập báo giá thấy
      ADMIN_ROUTES.orders.shortfallCards,
      RETURN_ROUTES.list,
    ]);
  });

  it("Sản xuất: Đơn sản xuất (gộp lịch) → Việc mẫu in (D137) → tiến độ đơn của khách (§E6) → xưởng in → bộ khuôn", () => {
    expect(hrefsOf(PRODUCTION_LABELS.navGroup)).toEqual([
      ADMIN_ROUTES.productionOrders.list,
      ADMIN_ROUTES.productionOrders.sampleQueue,
      ADMIN_ROUTES.orderProgress,
      // HOP-DONG-API §3: xác nhận đáp ứng
      ADMIN_ROUTES.pricingRoutes.list,
      ADMIN_ROUTES.workshops,
      ADMIN_ROUTES.plateSets.list,
    ]);
    expect(ADMIN_ROUTES.plateSets.detail("p-1")).toBe("/admin/plate-sets/p-1");
  });

  it("Nhập kho (03) gồm phiếu theo Đơn sản xuất và phiếu hàng hoàn", () => {
    expect(hrefsOf(NAV_GROUP_LABELS.receiving)).toEqual([
      ADMIN_ROUTES.receipts.list,
      RETURN_ROUTES.receipts.list,
    ]);
  });

  it("Kho (06): danh mục kho → vào kho → bảng sức chứa", () => {
    expect(hrefsOf(UI_LABELS.warehouseMap.workspace.navGroup)).toEqual([
      ADMIN_ROUTES.warehouses.list,
      ADMIN_ROUTES.warehouseMap.root,
      ADMIN_ROUTES.warehouseCapacity.list,
    ]);
  });

  it("Tồn kho (20): tra cứu trước (tổng quan, thùng LPN, lịch sử) rồi mới thao tác (điều chỉnh, cách ly); báo cáo XNT và truy xuất lô cuối", () => {
    expect(hrefsOf(NAV_GROUP_LABELS.inventory)).toEqual([
      INVENTORY_ROUTES.overview,
      // Tra cứu thùng LPN (docs 20 §4.1) — module 20 sở hữu
      INVENTORY_ROUTES.cartons,
      INVENTORY_ROUTES.movements,
      INVENTORY_ROUTES.adjustments,
      INVENTORY_ROUTES.quarantine,
      // HOP-DONG-API-1 §E1: báo cáo xuất–nhập–tồn (§E9) và truy xuất lô (§E10)
      ADMIN_ROUTES.reports.stockSummary,
      ADMIN_ROUTES.lots.list,
    ]);
  });

  it("Vận chuyển (09): lô giao → xếp xe → chuyến; công cụ, xe của công ty theo kho (XR-1), tài xế theo kho (cạnh Xe) và danh mục loại xe (không còn danh mục hãng; báo cáo lãi / lỗ vận chuyển đã ẩn 05/12)", () => {
    expect(hrefsOf(NAV_GROUP_LABELS.shipping)).toEqual([
      ADMIN_ROUTES.shipments.list,
      ADMIN_ROUTES.loadPlans.list,
      ADMIN_ROUTES.loads.list,
      ADMIN_ROUTES.loadEstimateTrial,
      ADMIN_ROUTES.vehicles,
      ADMIN_ROUTES.drivers,
      ADMIN_ROUTES.vehicleTypes,
    ]);
  });

  it("Thanh toán (15, 21): thu tiền → đối soát → công nợ → hoàn tiền → hoá đơn; đơn treo công nợ do Kế toán duyệt (15 §4.3)", () => {
    expect(hrefsOf(PAYMENT_LABELS.navGroup)).toEqual([
      PAYMENT_ROUTES.installments.list,
      PAYMENT_ROUTES.receipts.list,
      BANK_TRANSACTION_ROUTES.list,
      PAYMENT_ROUTES.receivables,
      // Sổ dòng tiền (duyệt 05/12, payment-bank-ledger) cạnh công nợ phải thu
      PAYMENT_ROUTES.bankLedger,
      ADMIN_ROUTES.orders.creditHolds,
      CREDIT_REQUEST_ROUTES.list,
      // Hàng chờ duyệt lịch thanh toán mặc định (§E4) cạnh đề nghị hạn mức — cùng người duyệt
      ADMIN_ROUTES.paymentSchedules,
      PAYMENT_ROUTES.refunds.list,
      PAYMENT_ROUTES.redeliveryRefunds,
      // HOP-DONG-API-L6 D, E: phí giao lại / phụ phí đổi địa chỉ Kế toán nhập
      PAYMENT_ROUTES.redeliveryFees,
      PAYMENT_ROUTES.addressSurcharges,
      EINVOICE_ROUTES.list,
      EINVOICE_ROUTES.register,
      EINVOICE_ROUTES.settings,
      // Thuế suất GTGT theo kỳ (chủ dự án 21/12/2026) cạnh cấu hình hoá đơn
      EINVOICE_ROUTES.taxRates,
      // Màn tài chính duyệt 05/12 (reporting-finance): Tổng quan tài chính, Thanh toán theo hợp đồng
      ADMIN_ROUTES.reports.finance,
      ADMIN_ROUTES.reports.contractPayments,
    ]);
  });

  it("Hệ thống: người dùng → phân quyền", () => {
    expect(hrefsOf(NAV_GROUP_LABELS.system)).toEqual([
      ADMIN_ROUTES.users.list,
      ADMIN_ROUTES.permissions,
    ]);
  });

  it("mỗi trang chỉ thuộc đúng một nhóm — trừ bản ẩn bằng `unlessPermission` (L-6)", () => {
    const items = NAV_GROUPS.flatMap((group) => group.items);
    const hrefs = items.filter((item) => !item.unlessPermission).map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    // Bản ẩn phải có bản thay thế mở bằng đúng mã đó — một người dùng không bao giờ thấy hai lần, cũng không mất mục
    for (const hidden of items) {
      const code = hidden.unlessPermission;
      if (!code) continue;
      const twin = items.find(
        (item) =>
          item !== hidden && item.href === hidden.href && item.anyPermission?.includes(code),
      );
      expect(twin).toBeDefined();
    }
  });

  it("tên nhóm không trùng nhau (drill-down mở màn con theo tên nhóm)", () => {
    const titles = NAV_GROUPS.map((group) => group.title);
    expect(new Set(titles).size).toBe(titles.length);
  });
});

/**
 * Route cũ chỉ còn chuyển hướng (giữ cho link / dấu trang đã lưu) — không cần mục menu. Thêm vào đây chỉ khi
 * trang thật sự chuyển hướng: test dưới kiểm điều đó.
 */
const LEGACY_REDIRECTS = [
  // Hộp yêu cầu báo giá từng bản đã bỏ (BE PR #560) → hộp yêu cầu báo giá dự án
  "/admin/design-quote-requests",
  // "Hồ sơ hàng tồn" gộp vào Tổng quan tồn kho (2026-12)
  "/admin/inventory-items",
  "/admin/moves",
  "/admin/packing",
  "/admin/picking",
  "/admin/production-schedule",
  "/admin/put-backs",
  "/admin/putaway",
];

/** Pages taken out of the menu on purpose: they still open by their address, and no quote depends on them. */
const OFF_MENU: readonly string[] = [
  // Owner 29/12: quotes are priced from the cost, so the standard price is a leftover reference
  ADMIN_ROUTES.standardPrices.list,
];

/** Mọi route tĩnh (không `[param]`) có `page.tsx` dưới `src/app/admin`. */
function staticAdminRoutes(): string[] {
  const app = join(process.cwd(), "src", "app");
  return readdirSync(join(app, "admin"), { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(`${sep}page.tsx`) || file === "page.tsx")
    .map((file) => `/${relative(app, join(app, "admin", file))}`.split(sep).join("/"))
    .map((file) => file.replace(/\/page\.tsx$/, ""))
    .filter((route) => !route.includes("["))
    .sort();
}

describe("NAV_GROUPS — mọi trang đều vào được từ sidebar", () => {
  const navPaths = NAV_GROUPS.flatMap((group) =>
    group.items.flatMap((item) => [item.href, ...(item.matchPrefixes ?? [])]),
  ).filter((href) => href !== ADMIN_ROUTES.home);
  // Trang trợ lý AI: có mục menu khi bật cờ ASSISTANT_UI (ASSISTANT_NAV_ENTRIES); tắt cờ thì trang trả notFound()
  navPaths.push(...ASSISTANT_NAV_ENTRIES.map((entry) => entry.item.href));

  it("trang /admin/** có mục menu, hoặc là trang con (tạo mới, nhập file…) của một mục, hoặc là route cũ", () => {
    const orphans = staticAdminRoutes().filter(
      (route) =>
        route !== ADMIN_ROUTES.home &&
        !OFF_MENU.includes(route) &&
        !LEGACY_REDIRECTS.some((legacy) => route === legacy || route.startsWith(`${legacy}/`)) &&
        !navPaths.some((path) => route === path || route.startsWith(`${path}/`)),
    );
    // Trang mới chưa gắn vào nhóm nào → thêm vào NAV_GROUPS (đúng nhóm của module sở hữu, docs 00 §3)
    expect(orphans).toEqual([]);
  });

  it("trang cố ý để ngoài menu thì không mục nào dẫn tới", () => {
    for (const route of OFF_MENU) expect(navPaths).not.toContain(route);
  });

  it("route cũ trong danh sách miễn trừ thật sự chỉ chuyển hướng", () => {
    for (const legacy of LEGACY_REDIRECTS) {
      const page = readFileSync(join(process.cwd(), "src", "app", `${legacy}/page.tsx`), "utf8");
      expect(page, legacy).toMatch(/\bredirect\(|<WorkspaceRedirect\b/);
    }
  });
});

describe("mục của trang đòi nhiều mã chỉ hiện khi có đủ mã của cổng trang (SOAT-BO1 Q2, BO1-7)", () => {
  const item = (id: string) => {
    const found = NAV_GROUPS.flatMap((group) => group.items).find((entry) => entry.id === id);
    if (!found) throw new Error(id);
    return found;
  };
  const visibleWith = (codes: readonly string[]) =>
    navItemVisibility((code) => codes.includes(code));

  it.each([
    [
      "einvoice-register",
      ["einvoices:EXPORT", "einvoices:VIEW_PAGE"],
      "einvoices-all-customers:READ",
    ],
    ["stock-summary", ["reporting-stock-summary:VIEW_PAGE"], "reporting-stock-summary:READ"],
    ["finance-overview", ["reporting-finance:VIEW_PAGE"], "reporting-finance:READ"],
    ["contract-payments", ["reporting-finance:VIEW_PAGE"], "reporting-finance:READ"],
    ["lot-trace", ["inventory-lot-traces:VIEW_PAGE"], "inventory-lot-traces:READ"],
    [
      "payment-schedule-queue",
      ["customer-payment-schedules:APPROVE"],
      "customer-payment-schedules:READ",
    ],
    ["order-progress", ["production-schedule:VIEW_PAGE"], "production-schedule:READ"],
    // BE `ProductionSampleQueueController`: production-orders:READ only (no VIEW_PAGE, no UPDATE).
    ["production-sample-queue", [], "production-orders:READ"],
    [
      "production-sample-queue",
      ["production-orders:VIEW_PAGE", "production-orders:UPDATE"],
      "production-orders:READ",
    ],
  ])("%s: thiếu %j + %s → ẩn; đủ → hiện", (id, partial, missing) => {
    expect(visibleWith(partial)(item(id))).toBe(false);
    expect(visibleWith([...partial, missing])(item(id))).toBe(true);
  });
});

describe("mục trợ lý AI (kế hoạch v2 FE-2, FE-3): chỉ hiện khi bật cờ ASSISTANT_UI và có quyền", () => {
  const item = (id: string) => {
    const found = navGroupsFor(true)
      .flatMap((group) => group.items)
      .find((entry) => entry.id === id);
    if (!found) throw new Error(id);
    return found;
  };
  const visible = (codes: readonly string[], flag: boolean) =>
    navItemVisibility((code) => codes.includes(code), flag);

  it.each([
    ["assistant-collections", ASSISTANT_ROUTES.collections, ASSISTANT_PERMISSIONS.collections],
    [
      "assistant-follow-ups",
      ASSISTANT_ROUTES.productionFollowUps,
      ASSISTANT_PERMISSIONS.productionFollowUps,
    ],
  ])("%s → %s, cần %s", (id, href, code) => {
    const entry = item(id);
    expect(entry.href).toBe(href);
    expect(entry.assistantOnly).toBe(true);
    // Cờ tắt → ẩn dù đủ quyền
    expect(visible([code], false)(entry)).toBe(false);
    // Cờ bật + có quyền → hiện; thiếu quyền → ẩn
    expect(visible([code], true)(entry)).toBe(true);
    expect(visible([], true)(entry)).toBe(false);
  });
});

describe("mục quản trị trợ lý AI (FE-7) — theo cờ ASSISTANT_UI và mã quyền", () => {
  const item = (id: string) => {
    const found = navGroupsFor(true)
      .flatMap((group) => group.items)
      .find((entry) => entry.id === id);
    if (!found) throw new Error(id);
    return found;
  };
  const all = [ASSISTANT_PERMISSIONS.feedbackRead, ASSISTANT_PERMISSIONS.usageRead];
  const visibleWith = (codes: readonly string[], flag: boolean) =>
    navItemVisibility((code) => codes.includes(code), flag);

  it.each([
    ["assistant-feedback", ASSISTANT_PERMISSIONS.feedbackRead],
    ["assistant-usage", ASSISTANT_PERMISSIONS.usageRead],
  ])("%s: cờ tắt → ẩn dù đủ quyền; cờ bật → cần đúng %s", (id, code) => {
    expect(visibleWith(all, false)(item(id))).toBe(false);
    expect(visibleWith([], true)(item(id))).toBe(false);
    expect(visibleWith([code], true)(item(id))).toBe(true);
  });

  it("chỉ quyền thống kê → thấy thống kê, không thấy câu trả lời bị chấm", () => {
    const visible = visibleWith([ASSISTANT_PERMISSIONS.usageRead], true);
    expect(visible(item("assistant-usage"))).toBe(true);
    expect(visible(item("assistant-feedback"))).toBe(false);
  });
});

describe("navGroupsFor — mục trợ lý chỉ có trong danh mục khi bật cờ", () => {
  const ids = (groups: ReturnType<typeof navGroupsFor>, title: string) =>
    groups.find((group) => group.title === title)?.items.map((item) => item.id) ?? [];
  const assistantIds = [
    "assistant-collections",
    "assistant-follow-ups",
    "assistant-feedback",
    "assistant-usage",
  ];

  it("cờ tắt: đúng NAV_GROUPS, không có mục trợ lý", () => {
    expect(navGroupsFor(false)).toBe(NAV_GROUPS);
    const all = NAV_GROUPS.flatMap((group) => group.items.map((item) => item.id));
    for (const id of assistantIds) expect(all).not.toContain(id);
  });

  it("cờ bật: chèn đúng chỗ — sau Đơn sản xuất, sau Đợt thanh toán, cuối Hệ thống", () => {
    const groups = navGroupsFor(true);
    const production = ids(groups, PRODUCTION_LABELS.navGroup);
    expect(production[production.indexOf("production-orders") + 1]).toBe("assistant-follow-ups");
    const payment = ids(groups, PAYMENT_LABELS.navGroup);
    expect(payment[payment.indexOf("installments") + 1]).toBe("assistant-collections");
    expect(ids(groups, NAV_GROUP_LABELS.system).slice(-2)).toEqual([
      "assistant-feedback",
      "assistant-usage",
    ]);
  });

  it("visibleNavGroups: cờ bật + đủ quyền → thấy 'Cần thu'; cờ tắt → không", () => {
    const can = navItemVisibility(() => true, true);
    const hrefs = (flag: boolean) =>
      visibleNavGroups(can, flag).flatMap((group) => group.items.map((item) => item.href));
    expect(hrefs(true)).toContain(ASSISTANT_ROUTES.collections);
    expect(hrefs(false)).not.toContain(ASSISTANT_ROUTES.collections);
  });
});
