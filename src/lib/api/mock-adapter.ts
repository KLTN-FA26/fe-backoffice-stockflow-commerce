/**
 * Mock adapter for axios.
 *
 * When `USE_MOCK=true` (server-only flag, see `src/lib/config.ts`) this
 * adapter intercepts every request and resolves it against `mock-data.ts` —
 * simulating server-side pagination, filtering, sorting, latency, and
 * occasional errors.
 *
 * `activateMockAdapter()` is only called (from `AppProviders`) when the
 * server-derived `isMock` flag is true — no env var is read here.
 *
 * **Only this file may import mock-data.ts** — enforced by CI grep.
 */

import axios, { AxiosError } from "axios";

import { AUTH_API_BASE, AUTH_PATHS } from "@/constants/auth";
import { PERMISSION_QUERY } from "@/constants/permissions";

import { api } from "./client";
import { mockWorkDayResponse } from "./mock-work-day";

import type { LegacyPaginatedResponse, PaginatedResponse } from "./query-factory";
import type { AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from "axios";

/* ── Types ───────────────────────────────────────────────────────────── */

export interface MockResponse<T = unknown> {
  status: number;
  data: T;
  headers: Record<string, string>;
  statusText?: string;
}

type RouteHandler = (config: AxiosRequestConfig) => Promise<MockResponse> | MockResponse;

/* ── Route registry ──────────────────────────────────────────────────── */

const routes = new Map<string, Map<string, RouteHandler>>();

export function registerMockRoute(method: string, pattern: string, handler: RouteHandler): void {
  const methodUpper = method.toUpperCase();
  if (!routes.has(methodUpper)) routes.set(methodUpper, new Map());
  routes.get(methodUpper)!.set(pattern, handler);
}

/* ── Helpers ─────────────────────────────────────────────────────────── */

/** A count read of a dashboard tile / work row: GET, page 0, size 1 (`fetchFilteredCount`, `workQueueRequestParams`). */
export function isCountProbe(config: AxiosRequestConfig): boolean {
  if ((config.method ?? "get").toLowerCase() !== "get") return false;
  const params = config.params as Record<string, unknown> | URLSearchParams | undefined;
  const size = params instanceof URLSearchParams ? params.get("size") : params?.size;
  return String(size) === "1";
}

/** Random delay between 200–500ms to simulate network latency. */
const delay = (ms?: number) =>
  new Promise<void>((r) => setTimeout(r, ms ?? 200 + Math.random() * 300));

/**
 * Paginate an array server-style — LEGACY 1-based (`page`, `pageSize`).
 * Các màn mock-only cũ (receipt, invoice…) vẫn gửi `page=1&pageSize=`; đổi chữ ký
 * hàm này sẽ làm rỗng các list đó. Route đã khớp BE PageResponse dùng `paginatePage`.
 */
export function paginate<T>(items: T[], page = 1, pageSize = 15): LegacyPaginatedResponse<T> {
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total: items.length,
    page,
    pageSize,
  };
}

/** Paginate theo BE PageResponse — `page` đánh số từ 0, `size`. */
export function paginatePage<T>(items: T[], page = 0, size = 15): PaginatedResponse<T> {
  const start = page * size;
  const totalElements = items.length;
  const totalPages = size <= 0 ? 0 : Math.ceil(totalElements / size);
  return {
    items: items.slice(start, start + size),
    totalElements,
    page,
    size,
    totalPages,
    hasNext: page + 1 < totalPages,
    hasPrevious: page > 0,
  };
}

/* ── Query params ────────────────────────────────────────────────────── */

/**
 * Axios chỉ gộp `config.params` vào `config.url` **bên trong adapter dựng sẵn**
 * (`helpers/resolveConfig.ts` cho xhr/fetch, `adapters/http.js` cho node).
 * `dispatchRequest` gọi custom adapter với `config` thô → `config.url` không có
 * query string, mọi route mock đọc `config.url?.split("?")[1]` sẽ thấy rỗng.
 *
 * Hàm này tự serialize để handler thấy đúng param. Mảng phát ra **key lặp lại**
 * (`status=A&status=B`) chứ không phải `status[]=` — khớp `params.getAll(key)`.
 */
export function serializeMockParams(params: unknown): string {
  if (!params) return "";
  if (params instanceof URLSearchParams) return params.toString();
  if (typeof params !== "object") return "";

  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
    if (value === undefined || value === null || value === "") continue;
    const list = Array.isArray(value) ? value : [value];
    for (const item of list) {
      if (item === undefined || item === null || item === "") continue;
      search.append(key, String(item));
    }
  }
  return search.toString();
}

/** Gắn query string đã serialize vào `config.url` để handler đọc được. */
function withQueryString<T extends AxiosRequestConfig>(config: T): T {
  const query = serializeMockParams(config.params);
  if (!query) return config;
  const base = config.url ?? "/";
  const separator = base.includes("?") ? "&" : "?";
  return { ...config, url: `${base}${separator}${query}` };
}

/* ── Match URL to registered pattern ─────────────────────────────────── */

function matchRoute(
  method: string,
  url: string,
): { handler: RouteHandler; params: Record<string, string> } | null {
  const methodRoutes = routes.get(method.toUpperCase());
  if (!methodRoutes) return null;

  for (const [pattern, handler] of methodRoutes) {
    const regex = new RegExp("^" + pattern.replace(/:(\w+)/g, "(?<$1>[^/]+)") + "$");
    const match = url.replace(/\?.*$/, "").match(regex);
    if (match) return { handler, params: match.groups ?? {} };
  }
  return null;
}

/**
 * Resolve a registered route handler + URL params without going through the
 * adapter. Dành cho test: adapter thật có delay 200–500ms và 5% lỗi 500 ngẫu
 * nhiên nên không test qua axios được (flaky).
 */
export function resolveMockRoute(
  method: string,
  url: string,
): { handler: RouteHandler; params: Record<string, string> } | null {
  return matchRoute(method, url);
}

/* ── Adapter ─────────────────────────────────────────────────────────── */

/**
 * Resolves once `registerAllMockRoutes()` has run. `activateMockAdapter()`
 * sets this before any request can reach `mockAdapter` (see below) — the
 * adapter itself awaits it, closing the race where a request fired before
 * the dynamic import of `./mock-routes` finished would find no routes
 * registered yet and get a bogus 404.
 */
let routesReady: Promise<void> | undefined;
const networkAdapter = axios.getAdapter(api.defaults.adapter);

async function mockAdapter(config: InternalAxiosRequestConfig): Promise<AxiosResponse> {
  // Mock identity uses the same HttpOnly BFF boundary as production.
  if (
    (config.baseURL === AUTH_API_BASE &&
      Object.values(AUTH_PATHS).some((path) => path === config.url)) ||
    config.url === PERMISSION_QUERY.path ||
    config.url === "/identity/roles" ||
    config.url?.startsWith("/identity/roles/") ||
    config.url === "/identity/users" ||
    // Việc đang phụ trách của một Sale (sales-owner BR-S08) là route mock, không qua BFF.
    (config.url?.startsWith("/identity/users/") && !config.url.endsWith("/handover-summary"))
  )
    return networkAdapter(config);
  if (routesReady) await routesReady;

  const url = config.url ?? "/";
  const method = (config.method ?? "GET").toUpperCase();

  // Ngày mẫu của "Việc của bạn" (`?mockDay=busy|empty`) — chỉ lệnh đếm của trang, tắt thì không làm gì; đứng trước
  // khớp route vì vài hàng chờ chưa có route mock
  const workDay = mockWorkDayResponse(method, withQueryString(config).url ?? url);
  const matched = matchRoute(method, url);
  if (!matched && !workDay) {
    console.warn(`[mock-adapter] No handler for ${method} ${url}`);
    return settleMockResponse({ status: 404, data: { message: "Not found" }, headers: {} }, config);
  }

  // Simulate latency
  await delay();

  // 5% random server error for resilience testing — not on a count probe (a page of size 1: the home tiles and work
  // rows), which shows "Không tải được" with no retry and made a tile such as "Đơn bị treo tín dụng" look broken
  if (!isCountProbe(config) && Math.random() < 0.05) {
    return settleMockResponse(
      {
        status: 500,
        data: {
          code: "MOCK_RANDOM_ERROR",
          message: "Lỗi ngẫu nhiên từ mock server (5% chance)",
          traceId: `mock-${Date.now()}`,
        },
        headers: {},
      },
      config,
    );
  }

  if (workDay || !matched)
    return settleMockResponse(workDay ?? { status: 404, data: null, headers: {} }, config);

  // Handler nhận config có query string (axios không tự serialize cho custom
  // adapter) + URL params đã match.
  const handlerConfig = withQueryString(config);
  (handlerConfig as AxiosRequestConfig & { _mockParams: Record<string, string> })._mockParams =
    matched.params;

  return settleMockResponse(await matched.handler(handlerConfig), config);
}

function settleMockResponse(response: MockResponse, config: AxiosRequestConfig): AxiosResponse {
  const axiosResponse: AxiosResponse = {
    data: response.data,
    status: response.status,
    statusText: response.statusText ?? String(response.status),
    headers: response.headers,
    config: config as InternalAxiosRequestConfig,
    request: undefined,
  };
  const validateStatus =
    config.validateStatus ?? ((status: number) => status >= 200 && status < 300);
  if (!validateStatus(response.status)) {
    throw new AxiosError(
      getMockErrorMessage(response.data),
      undefined,
      config as InternalAxiosRequestConfig,
      undefined,
      axiosResponse,
    );
  }
  return axiosResponse;
}

function getMockErrorMessage(data: unknown): string {
  if (
    typeof data === "object" &&
    data !== null &&
    "message" in data &&
    typeof data.message === "string"
  ) {
    return data.message;
  }
  return "Mock request failed";
}

/* ── Activate ────────────────────────────────────────────────────────── */

export function activateMockAdapter(): void {
  // Register all mock routes before activating the adapter. The dynamic
  // import is async even though the module is already bundled, so the
  // adapter must await `routesReady` (set below) rather than assume routes
  // exist by the time the first request arrives.
  routesReady = Promise.all([
    import("./mock-routes"),
    import("./mock-routes-orders"),
    import("./mock-routes-goods-receipts"),
    import("./mock-routes-variants"),
    import("./mock-routes-product-images"),
    import("./mock-routes-uom-conversions"),
    import("./mock-routes-customer-skus"),
    import("./mock-routes-sales-owner-access"),
    import("./mock-routes-customers"),
    import("./mock-routes-standard-prices"),
    import("./mock-routes-payment"),
    import("./mock-routes-einvoice"),
    import("./mock-routes-refunds"),
    import("./mock-routes-attributes"),
    import("./mock-routes-product-attributes"),
    import("./mock-routes-print-configs"),
    import("./mock-routes-design-library"),
    import("./mock-routes-inventory"),
    import("./mock-routes-inventory-items"),
    import("./mock-routes-notifications"),
    import("./mock-routes-reports"),
    import("./mock-routes-fulfillment"),
    import("./mock-routes-warehouse-layout"),
    import("./mock-routes-dispatch"),
    import("./mock-routes-taxonomy"),
    import("./mock-routes-vehicle-types"),
    import("./mock-routes-vehicles"),
    import("./mock-routes-drivers"),
    import("./mock-routes-load-estimates"),
    import("./mock-routes-load-plans"),
    import("./mock-routes-warehouses"),
    import("./mock-routes-returns"),
    import("./mock-routes-return-receipts"),
    import("./mock-routes-wf02"),
    import("./mock-routes-putaway"),
    import("./mock-routes-putaway-trips"),
    import("./mock-routes-bin-packing"),
    import("./mock-routes-freight"),
    import("./mock-routes-distance-policy"),
    import("./mock-routes-assistant"),
    import("./mock-routes-work-queue"),
    import("./mock-routes-production-samples"),
    import("./mock-routes-bank-transactions"),
    import("./mock-routes-finance"),
    import("./mock-routes-handover-grants"),
    import("./mock-routes-quote-round"),
  ]).then(
    ([
      { registerAllMockRoutes },
      { registerOrderMockRoutes },
      { registerGoodsReceiptMockRoutes },
      { registerVariantMockRoutes },
      { registerProductImageMockRoutes },
      { registerUomConversionMockRoutes },
      { registerCustomerSkuMockRoutes },
      { registerSalesOwnerAccessMockRoutes },
      { registerCustomerMockRoutes },
      { registerStandardPriceMockRoutes },
      { registerPaymentMockRoutes },
      { registerEInvoiceMockRoutes },
      { registerRefundMockRoutes },
      { registerAttributeMockRoutes },
      { registerProductAttributeMockRoutes },
      { registerPrintConfigMockRoutes },
      { registerDesignLibraryMockRoutes },
      { registerInventoryMockRoutes },
      { registerInventoryItemMockRoutes },
      { registerNotificationMockRoutes },
      { registerReportMockRoutes },
      { registerFulfillmentMockRoutes },
      { registerWarehouseLayoutMockRoutes },
      { registerDispatchMockRoutes },
      { registerTaxonomyMockRoutes },
      { registerVehicleTypeMockRoutes },
      { registerVehicleMockRoutes },
      { registerDriverMockRoutes },
      { registerLoadEstimateMockRoutes },
      { registerLoadPlanMockRoutes },
      { registerWarehouseMockRoutes },
      { registerReturnMockRoutes },
      { registerReturnReceiptMockRoutes },
      { registerWf02MockRoutes },
      { registerPutawayMockRoutes },
      { registerPutawayTripMockRoutes },
      { registerBinPackingMockRoutes },
      { registerFreightMockRoutes },
      { registerDistancePolicyMockRoutes },
      { registerAssistantMockRoutes },
      { registerWorkQueueMockRoutes },
      { registerProductionSampleMockRoutes },
      { registerBankTransactionMockRoutes },
      { registerFinanceMockRoutes },
      { registerHandoverGrantMockRoutes },
      { registerQuoteRoundMockRoutes },
    ]) => {
      registerAllMockRoutes();
      // Hàng chờ chưa có dữ liệu mock (trang "Việc của bạn"): TRƯỚC module đơn — `/orders/...` tĩnh phải khớp trước `/orders/:id`
      registerWorkQueueMockRoutes();
      // Đợt báo giá theo giá vốn (gói P1–P9): trước module đơn và WF-02 — mỗi gói điền ô của mình trong file đó
      registerQuoteRoundMockRoutes();
      // Mẫu in theo SKU (D137): `/production-orders/sample-queue` phải khớp trước `/production-orders/:id` của module đơn
      registerProductionSampleMockRoutes();
      // Giá đặt xe và công tắc ghép đơn (VC-11, VC-13)
      registerFreightMockRoutes();
      registerDistancePolicyMockRoutes();
      registerPutawayMockRoutes();
      registerPutawayTripMockRoutes();
      registerBinPackingMockRoutes();
      // WF-02 (báo giá, hợp đồng của đơn, chat Sale) TRƯỚC đơn: `/orders/:id/contract…` phải khớp trước mọi
      // mẫu `/orders/:id/…` chung của module đơn (khớp theo thứ tự đăng ký).
      registerWf02MockRoutes();
      // Cho giao trước (K5): `/orders/:id/handover-grants` và lệnh cho / huỷ trên đợt giao, trước mẫu chung của đơn
      registerHandoverGrantMockRoutes();
      registerOrderMockRoutes();
      // Trả hàng (WF-05 BO-12): `/goods-receipts/returns` phải đứng TRƯỚC `/goods-receipts/:id` (khớp theo thứ tự
      // đăng ký).
      registerReturnMockRoutes();
      registerReturnReceiptMockRoutes();
      registerGoodsReceiptMockRoutes();
      registerVariantMockRoutes();
      registerProductImageMockRoutes();
      registerUomConversionMockRoutes();
      registerCustomerSkuMockRoutes();
      // Sale phụ trách khách: `/customers/duplicates` phải khớp trước `/customers/:customerId`.
      registerSalesOwnerAccessMockRoutes();
      registerCustomerMockRoutes();
      registerStandardPriceMockRoutes();
      registerPaymentMockRoutes();
      // Giao dịch ngân hàng SePay (K2); công nợ phải thu và màn tài chính (cùng điều kiện tập đợt với BE)
      registerBankTransactionMockRoutes();
      registerFinanceMockRoutes();
      registerEInvoiceMockRoutes();
      registerRefundMockRoutes();
      registerAttributeMockRoutes();
      registerProductAttributeMockRoutes();
      registerPrintConfigMockRoutes();
      registerDesignLibraryMockRoutes();
      registerInventoryMockRoutes();
      registerInventoryItemMockRoutes();
      registerNotificationMockRoutes();
      registerReportMockRoutes();
      registerFulfillmentMockRoutes();
      registerWarehouseLayoutMockRoutes();
      registerDispatchMockRoutes();
      registerTaxonomyMockRoutes();
      registerVehicleTypeMockRoutes();
      // Xe theo kho (XR-1): `/fulfillment/vehicles/fleet` khai trước `/:id` trong chính file
      registerVehicleMockRoutes();
      // Hồ sơ tài xế theo kho (P1): `/fulfillment/drivers/candidates` khai trước `/:id` trong chính file
      registerDriverMockRoutes();
      registerLoadEstimateMockRoutes();
      registerLoadPlanMockRoutes();
      // Danh mục kho của module 06 (`/warehouses`)
      registerWarehouseMockRoutes();
      // Trợ lý AI (`/assistant/...`); FE chỉ gọi khi bật cờ ASSISTANT_UI
      registerAssistantMockRoutes();
    },
  );

  api.defaults.adapter = mockAdapter;
  console.info("[mock-adapter] Activated — feature data is mocked; auth uses the BFF");
}

/** Auth mocks obtain staff data only through the adapter boundary. */
export async function getMockStaffUsers() {
  const { staffUsers } = await import("@/lib/mock-data");
  return staffUsers;
}
