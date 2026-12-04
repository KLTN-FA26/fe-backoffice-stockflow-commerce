import { WAREHOUSE_FLOOR_API, WAREHOUSE_FLOOR_LIMITS } from "@/constants/warehouse-floor";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import {
  cycleCountDto,
  incomingProductionDto,
  loadDto,
  myShiftDto,
  packingSessionDto,
  pickTaskDto,
  putawayTripDto,
  putawayWaitingDto,
  putBackDto,
  receiptDto,
  sectionDto,
  warehouseFloorEnvelopeDto,
} from "./schemas";

import type { z } from "zod";
import type { WarehouseFloor } from "./types";

const PARTS = {
  myPickTasks: sectionDto(pickTaskDto),
  myCycleCounts: sectionDto(cycleCountDto),
  putawayWaiting: sectionDto(putawayWaitingDto),
  packingQueue: sectionDto(packingSessionDto),
  putBacks: sectionDto(putBackDto),
  receiptsInProgress: sectionDto(receiptDto),
  loadsToLoad: sectionDto(loadDto),
  incomingProduction: sectionDto(incomingProductionDto),
  myPutawayTrip: putawayTripDto,
  myPackingSession: packingSessionDto,
  myShift: myShiftDto,
} satisfies Record<string, z.ZodType>;

type Parts = { -readonly [K in keyof typeof PARTS]?: z.infer<(typeof PARTS)[K]> };

/**
 * Parse tại biên, từng thẻ một: khung ngoài sai → lỗi hợp đồng cả màn; một thẻ sai → thẻ đó vào `failedSections`
 * (hiện "Không tải được"), các thẻ khác vẫn hiện — cùng cách hiển thị với thẻ BE báo lỗi.
 */
export function parseWarehouseFloor(data: unknown): WarehouseFloor {
  const envelope = warehouseFloorEnvelopeDto.safeParse(data);
  if (!envelope.success) {
    throw new ApiError(502, "INVALID_REPORT_CONTRACT", "Dữ liệu trả về không đúng định dạng");
  }
  const raw: Record<string, unknown> = envelope.data;
  const failed = new Set(envelope.data.failedSections ?? []);
  const parts: Parts = {};
  for (const key of Object.keys(PARTS) as (keyof typeof PARTS)[]) {
    if (raw[key] === undefined || raw[key] === null) continue;
    const parsed = PARTS[key].safeParse(raw[key]);
    if (parsed.success) Object.assign(parts, { [key]: parsed.data });
    else failed.add(key);
  }
  const { generatedAt, businessDate, warehouse } = envelope.data;
  return { generatedAt, businessDate, warehouse, ...parts, failedSections: [...failed] };
}

/** `GET /reports/warehouse-floor` — `warehouseId` bắt buộc (người dùng làm ở một kho tại một thời điểm). */
export async function fetchWarehouseFloor(
  warehouseId: string,
  signal?: AbortSignal,
): Promise<WarehouseFloor> {
  const { data } = await api.get<unknown>(WAREHOUSE_FLOOR_API, {
    params: { warehouseId, rows: WAREHOUSE_FLOOR_LIMITS.rows },
    signal,
  });
  return parseWarehouseFloor(data);
}
