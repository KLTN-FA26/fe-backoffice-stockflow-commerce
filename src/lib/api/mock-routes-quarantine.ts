/**
 * Mock tra cứu thùng + cách ly / gỡ cách ly (BE StockPackageController, docs 20 §4.8, BR-21), chỉ dùng khi
 * USE_MOCK=true.
 *
 * Hợp đồng chép từ BE develop df34c338: `GET /inventory/stock-packages/{lpn}`, `POST …/quarantine`
 * (thùng tự do, nguyên thùng, vào khu QUARANTINE cùng kho; không qua duyệt), `POST …/quarantine-release`
 * (mở nhiệm vụ cất hàng QUARANTINE_RELEASE, thùng vẫn cách ly tới khi cất xong). Thùng lấy từ sổ thùng mock.
 * Không mô phỏng giữ hàng cho đơn (STOCK_PACKAGE_HELD) vì mock thùng không có khoản giữ.
 */

import { QUARANTINE_API } from "@/constants/quarantine";

import { registerMockRoute } from "./mock-adapter";
import {
  compareLookup,
  LOOKUP_SEARCH_MIN,
  lookupContext,
  lookupFields,
  matchesLookup,
} from "./mock-carton-lookup";
import { registerLocationSummaryMockRoute } from "./mock-routes-location-summary";
import {
  findMockCarton,
  isMockQuarantined,
  listMockCartons,
  mockWarehouseCodeOf,
  openMockReleaseTask,
  setMockQuarantined,
} from "./mock-inventory-cartons";
import { hasPendingMockAdjustment } from "./mock-routes-inventory";
import { MOCK_AREAS } from "./mock-routes-goods-receipts-store";
import { getWarehouseStore } from "./mock-warehouse-store";
import { beError, isRecord, parseJsonBody, readString } from "./mock-routes-purchase-orders-store";

import type { AxiosRequestConfig } from "axios";
import type { MockCarton } from "./mock-inventory-cartons";

const ok = (data: unknown, status = 200) => ({
  status,
  data: { success: true, data },
  headers: {},
});
// Cùng đường dẫn với `QUARANTINE_API` (`:lpn` thay cho LPN đã mã hoá).
const STOCK_PACKAGES = QUARANTINE_API.carton("").replace(/\/$/, "");

function lpnOf(config: AxiosRequestConfig): string {
  const params: unknown = "_mockParams" in config ? config._mockParams : undefined;
  return typeof params === "object" && params !== null && "lpn" in params
    ? readString(params.lpn)
    : "";
}

/** `StockPackageDetailResponse`: hàng trong thùng mang trạng thái tồn (docs 20 §5.1). */
function detail(carton: MockCarton) {
  const { pkg } = carton;
  const holding = pkg.status === "IN_STOCK" || pkg.status === "RECEIVING";
  const stockStatus = isMockQuarantined(pkg.lpn)
    ? "QUARANTINE"
    : pkg.status === "RECEIVING"
      ? "INBOUND"
      : "AVAILABLE";
  return {
    lpn: pkg.lpn,
    sku: carton.sku,
    unitOfMeasure: "CARTON",
    nominalQty: pkg.nominalQty,
    ...(pkg.countedAt ? { countedAt: pkg.countedAt } : {}),
    ...(carton.lotNumber ? { lotNumber: carton.lotNumber } : {}),
    onHand: holding ? pkg.quantity : 0,
    reserved: 0,
    status: pkg.status,
    ...(pkg.locationCode ? { locationCode: pkg.locationCode } : {}),
    contents: holding
      ? [
          {
            ...(carton.lotNumber ? { lotNumber: carton.lotNumber } : {}),
            status: stockStatus,
            onHand: pkg.quantity,
            reserved: 0,
          },
        ]
      : [],
  };
}

/** BE `StockPackageResponse` — một dòng của danh sách thùng. */
function row(carton: MockCarton) {
  const { pkg } = carton;
  const holding = pkg.status === "IN_STOCK" || pkg.status === "RECEIVING";
  return {
    lpn: pkg.lpn,
    sku: carton.sku,
    unitOfMeasure: "CARTON",
    nominalQty: pkg.nominalQty,
    ...(pkg.countedAt ? { countedAt: pkg.countedAt } : {}),
    ...(carton.lotNumber ? { lotNumber: carton.lotNumber } : {}),
    onHand: holding ? pkg.quantity : 0,
    reserved: 0,
    status: pkg.status,
    ...(pkg.locationCode ? { locationCode: pkg.locationCode } : {}),
  };
}

const LIVE = ["RECEIVING", "IN_STOCK"];

/** Tham số lặp lại (`status=A&status=B`) — mảng hoặc một giá trị; vắng → null. */
function listParam(value: unknown): string[] | null {
  if (Array.isArray(value)) return value.map((item) => readString(item)).filter(Boolean);
  const single = readString(value);
  return single ? [single] : null;
}
const SIZE_DEFAULT = 20;
const SIZE_MAX = 100;

/**
 * `GET /inventory/stock-packages?location&sku&status&page&size` (BE `StockPackageLookup#cartons`): đúng một mã vị trí,
 * SKU khớp nguyên văn, trạng thái mặc định RECEIVING + IN_STOCK, sắp theo LPN, trang từ 0.
 */
async function list(config: AxiosRequestConfig) {
  const params = isRecord(config.params) ? config.params : {};
  const page = params.page === undefined ? 0 : Number(params.page);
  const size = params.size === undefined ? SIZE_DEFAULT : Number(params.size);
  if (!Number.isInteger(page) || page < 0 || !Number.isInteger(size) || size < 1 || size > SIZE_MAX)
    return beError(400, "UNSUPPORTED_PARAMETER", "Unsupported parameter value");
  const location = readString(params.location).toUpperCase();
  const sku = readString(params.sku).toUpperCase();
  const q = readString(params.q).trim();
  // BE #461: q ngắn hơn 3 ký tự → 400 VALIDATION_FAILED
  if (q && q.length < LOOKUP_SEARCH_MIN)
    return beError(400, "VALIDATION_FAILED", "Invalid request data", [
      { field: "q", message: "q must have at least 3 characters", code: "Size" },
    ]);
  const statuses = listParam(params.status) ?? LIVE;
  const warehouseId = readString(params.warehouseId);
  const warehouse = warehouseId ? getWarehouseStore().warehouses.get(warehouseId) : undefined;
  if (warehouseId && !warehouse) return beError(404, "WAREHOUSE_NOT_FOUND", "Warehouse not found");
  const context = await lookupContext();
  const filters = {
    warehouseCode: warehouse?.prefix.toUpperCase() ?? null,
    lotNumber: readString(params.lotNumber).toUpperCase(),
    q,
    stockStatuses: listParam(params.stockStatus),
  };
  const rows = (await listMockCartons())
    .filter(
      (carton) =>
        statuses.includes(carton.pkg.status) &&
        (!location || (carton.pkg.locationCode ?? "").toUpperCase() === location) &&
        (!sku || carton.sku.toUpperCase() === sku) &&
        matchesLookup(carton, filters),
    )
    .sort(compareLookup(readString(params.sort), context));
  const totalPages = Math.ceil(rows.length / size);
  return ok({
    items: rows
      .slice(page * size, page * size + size)
      .map((carton) => ({ ...row(carton), ...lookupFields(carton, context) })),
    page,
    size,
    totalElements: rows.length,
    totalPages,
    hasNext: page + 1 < totalPages,
    hasPrevious: page > 0,
  });
}

async function load(config: AxiosRequestConfig) {
  const lpn = lpnOf(config);
  const carton = await findMockCarton(lpn);
  return carton
    ? { carton }
    : { error: beError(404, "STOCK_PACKAGE_NOT_FOUND", `No carton with LPN ${lpn}`) };
}

async function quarantine(config: AxiosRequestConfig) {
  const body = parseJsonBody(config.data);
  const location = readString(body.locationCode).toUpperCase();
  const reason = readString(body.reason);
  const fieldErrors = [
    ...(location
      ? []
      : [{ field: "locationCode", message: "locationCode is required", code: "NotBlank" }]),
    ...(reason ? [] : [{ field: "reason", message: "reason is required", code: "NotBlank" }]),
  ];
  if (fieldErrors.length)
    return beError(400, "VALIDATION_FAILED", "Invalid request data", fieldErrors);
  const loaded = await load(config);
  if (loaded.error) return loaded.error;
  const { carton } = loaded;
  if (isMockQuarantined(carton.pkg.lpn))
    return beError(409, "STOCK_PACKAGE_QUARANTINED", "The carton is already in quarantine");
  if (carton.pkg.status !== "IN_STOCK")
    return beError(409, "INVALID_STOCK_PACKAGE_TRANSITION", "This stock package cannot do that");
  if (MOCK_AREAS[location] !== "QUARANTINE")
    return beError(409, "LOCATION_AREA_MISMATCH", "The location is not a QUARANTINE area");
  if (mockWarehouseCodeOf(location) !== mockWarehouseCodeOf(carton.pkg.locationCode))
    return beError(
      409,
      "MOVE_ACROSS_WAREHOUSES",
      "Stock moves only between locations of one warehouse",
    );
  if (hasPendingMockAdjustment(carton.pkg.id))
    return beError(
      409,
      "STOCK_PACKAGE_DECISION_PENDING",
      "A decision about this carton is already under way",
    );
  // Cách ly là đổi chỗ + trạng thái tồn, không đổi số lượng: không qua duyệt (docs 20 §4.8).
  carton.pkg.locationCode = location;
  setMockQuarantined(carton.pkg.lpn, true);
  return ok(detail(carton));
}

async function release(config: AxiosRequestConfig) {
  const loaded = await load(config);
  if (loaded.error) return loaded.error;
  const { carton } = loaded;
  if (!isMockQuarantined(carton.pkg.lpn))
    return beError(409, "STOCK_PACKAGE_NOT_QUARANTINED", "The carton is not in quarantine");
  if (hasPendingMockAdjustment(carton.pkg.id))
    return beError(
      409,
      "STOCK_PACKAGE_DECISION_PENDING",
      "A decision about this carton is already under way",
    );
  // Gọi lại trả đúng nhiệm vụ đã mở; thùng vẫn cách ly tới khi cất xong (docs 20 §4.8 bước 3).
  return ok(openMockReleaseTask(carton));
}

export function registerQuarantineMockRoutes(): void {
  registerMockRoute("GET", STOCK_PACKAGES, list);
  // WF-05: phiếu hoàn còn thùng cách ly — kho mock không có sổ kho của phiếu hoàn nên trả rỗng (không bịa đơn / LPN).
  // Đăng ký trước `:lpn` để không bị đọc như một LPN.
  registerMockRoute("GET", QUARANTINE_API.returns, async () => ok([]));
  registerLocationSummaryMockRoute();
  registerMockRoute("GET", `${STOCK_PACKAGES}/:lpn`, async (config) => {
    const loaded = await load(config);
    if (loaded.error) return loaded.error;
    return ok({ ...detail(loaded.carton), ...lookupFields(loaded.carton, await lookupContext()) });
  });
  registerMockRoute("POST", `${STOCK_PACKAGES}/:lpn/quarantine`, quarantine);
  registerMockRoute("POST", `${STOCK_PACKAGES}/:lpn/quarantine-release`, release);
}
