/**
 * Mock routes — xếp thử một ô kệ (BE `BinPackingService`, owner 2026-12-04): ô như đang đứng và ô gợi ý của nhiệm vụ
 * cất kèm thùng sắp cất. Mock xếp lưới đơn giản (hàng theo bề rộng, cột theo chiều dài, chồng tầng) với khe hở mặc
 * định của kho (10 mm) và hệ số sử dụng 100% — không phải thuật toán điểm cực của BE, chỉ đủ để demo hình 3D và "không
 * lọt". Chỉ dùng khi USE_MOCK=true.
 */

import {
  PUTAWAY_TASK_PERMISSIONS,
  STOCK_PACKAGE_PERMISSIONS,
  WAREHOUSE_CAPACITY_LIMITS,
} from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import { listMockCartons } from "./mock-inventory-cartons";
import { cartonOf, findPutawayTask } from "./mock-putaway-store";
import { currentActor, forbidden, routeParam } from "./mock-routes-fulfillment-store";
import { beError, beOk, readParams, readString } from "./mock-routes-purchase-orders-store";
import { getWarehouseStore } from "./mock-warehouse-store";

/** ASSUMPTION (mock), như `mock-putaway-store`: mọi thùng 0,6 × 0,4 × 0,4 m. */
const CARTON_MM = { width: 600, length: 400, height: 400 } as const;
/** ASSUMPTION (mock): mọi kho để thiết lập mặc định — khe hở 10 mm, hệ số 100%. */
const CLEARANCE_MM = WAREHOUSE_CAPACITY_LIMITS.clearanceMmDefault;
const FILL_LIMIT_PERCENT = WAREHOUSE_CAPACITY_LIMITS.factorPercentMax;

type Kind = "STANDING" | "RESERVED" | "INCOMING";

interface MockItem {
  lpn: string;
  sku: string;
  kind: Kind;
}

const upper = (value: string | null | undefined) => (value ?? "").trim().toUpperCase();

function binOf(code: string) {
  for (const shelf of getWarehouseStore().shelves) {
    for (const level of shelf.levels) {
      const bin = level.bins.find((b) => upper(b.locationCode) === upper(code));
      if (bin) return { bin, level };
    }
  }
  return null;
}

/** Lưới đều: tầng dưới đầy mới lên tầng trên (thùng cùng cỡ nên luôn kê trọn); hết chỗ → `left` NO_SPACE. */
function pack(widthMm: number, lengthMm: number, heightMm: number | null, items: MockItem[]) {
  const gap = CLEARANCE_MM;
  const across = Math.max(0, Math.floor((widthMm - gap) / (CARTON_MM.width + gap)));
  const along = Math.max(0, Math.floor((lengthMm - gap) / (CARTON_MM.length + gap)));
  const perLayer = across * along;
  const layers =
    heightMm === null ? Number.POSITIVE_INFINITY : Math.floor(heightMm / CARTON_MM.height);
  const placed = [];
  const left = [];
  for (const [index, item] of items.entries()) {
    const layer = perLayer === 0 ? Number.POSITIVE_INFINITY : Math.floor(index / perLayer);
    if (layer >= layers) {
      left.push({ ...item, reason: "NO_SPACE" as const });
      continue;
    }
    const slot = index % perLayer;
    placed.push({
      ...item,
      xMm: gap + (slot % across) * (CARTON_MM.width + gap),
      yMm: gap + Math.floor(slot / across) * (CARTON_MM.length + gap),
      zMm: layer * CARTON_MM.height,
      widthMm: CARTON_MM.width,
      lengthMm: CARTON_MM.length,
      heightMm: CARTON_MM.height,
      turned: false,
    });
  }
  return { placed, left };
}

async function packingOf(code: string, incoming: MockItem | null) {
  const found = binOf(code);
  if (!found) return null;
  const { bin, level } = found;
  const standing: MockItem[] = (await listMockCartons())
    .filter(
      (c) =>
        c.pkg.status === "IN_STOCK" &&
        upper(c.pkg.locationCode) === upper(code) &&
        upper(c.pkg.lpn) !== upper(incoming?.lpn),
    )
    .map((c) => ({ lpn: c.pkg.lpn, sku: c.sku, kind: "STANDING" }));
  const items = incoming ? [...standing, incoming] : standing;
  const widthMm = Math.round(bin.footprint.width * 1000);
  const lengthMm = Math.round(bin.footprint.length * 1000);
  const heightMm = level.usableHeight == null ? null : Math.round(level.usableHeight * 1000);
  const { placed, left } = pack(widthMm, lengthMm, heightMm, items);
  const volume = heightMm === null ? null : widthMm * lengthMm * heightMm;
  const used = placed.length * CARTON_MM.width * CARTON_MM.length * CARTON_MM.height;
  const fits = left.length === 0;
  return {
    locationCode: bin.locationCode,
    widthM: bin.footprint.width,
    lengthM: bin.footprint.length,
    ...(level.usableHeight == null ? {} : { heightM: level.usableHeight }),
    drawable: true,
    fits,
    clearanceMm: CLEARANCE_MM,
    ...(volume
      ? {
          fillPercent: Math.round((used / volume) * 1000) / 10,
          fillLimitPercent: FILL_LIMIT_PERCENT,
        }
      : {}),
    ...(incoming && !fits ? { refusal: "NO_ROOM", refusalCause: "PACKING" } : {}),
    placed,
    left,
  };
}

export function registerBinPackingMockRoutes(): void {
  registerMockRoute("GET", "/inventory/stock-packages/bin-packing", async (config) => {
    if (!(await currentActor()).can(STOCK_PACKAGE_PERMISSIONS.read)) return forbidden();
    const code = readString(readParams(config).locationCode);
    const packing = await packingOf(code, null);
    if (!packing) return beError(404, "LOCATION_NOT_FOUND", `No bin ${code}`);
    return beOk(packing);
  });
  registerMockRoute(
    "GET",
    "/putaway-tasks/:id/suggestions/:locationCode/packing",
    async (config) => {
      if (!(await currentActor()).can(PUTAWAY_TASK_PERMISSIONS.read)) return forbidden();
      const task = await findPutawayTask(routeParam(config, "id"));
      if (!task) return beError(404, "PUTAWAY_TASK_NOT_FOUND", "No putaway task");
      const carton = await cartonOf(task);
      const packing = await packingOf(routeParam(config, "locationCode"), {
        lpn: task.lpn,
        sku: carton?.sku ?? task.sku,
        kind: "INCOMING",
      });
      if (!packing) return beError(422, "PUTAWAY_TARGET_NOT_BIN", "Put away into a bin");
      return beOk(packing);
    },
  );
}
