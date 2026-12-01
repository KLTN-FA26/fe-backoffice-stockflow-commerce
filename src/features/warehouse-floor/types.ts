import type { z } from "zod";
import type {
  cycleCountDto,
  incomingProductionDto,
  loadDto,
  packingSessionDto,
  pickTaskDto,
  putawayTripDto,
  putawayWaitingDto,
  putBackDto,
  receiptDto,
  sectionDto,
  warehouseFloorEnvelopeDto,
} from "./schemas";

type SectionOf<T extends z.ZodType> = z.infer<ReturnType<typeof sectionDto<T>>>;

export type PickTask = z.infer<typeof pickTaskDto>;
export type PutawayTrip = z.infer<typeof putawayTripDto>;
export type PackingSession = z.infer<typeof packingSessionDto>;
export type CycleCount = z.infer<typeof cycleCountDto>;
export type PutawayWaiting = z.infer<typeof putawayWaitingDto>;
export type PutBack = z.infer<typeof putBackDto>;
export type ReceiptInProgress = z.infer<typeof receiptDto>;
export type LoadToLoad = z.infer<typeof loadDto>;
export type IncomingProduction = z.infer<typeof incomingProductionDto>;
export type FloorSection<T> = { count: number; severity: string; urgent: number; items: T[] };

/** Response đã parse. Thẻ vắng = người dùng không có quyền làm việc đó (ẩn) hoặc không có việc dở. */
export interface WarehouseFloor {
  generatedAt: string;
  businessDate: string;
  warehouse: z.infer<typeof warehouseFloorEnvelopeDto>["warehouse"];
  myPickTasks?: SectionOf<typeof pickTaskDto>;
  myCycleCounts?: SectionOf<typeof cycleCountDto>;
  putawayWaiting?: SectionOf<typeof putawayWaitingDto>;
  packingQueue?: SectionOf<typeof packingSessionDto>;
  putBacks?: SectionOf<typeof putBackDto>;
  receiptsInProgress?: SectionOf<typeof receiptDto>;
  loadsToLoad?: SectionOf<typeof loadDto>;
  incomingProduction?: SectionOf<typeof incomingProductionDto>;
  myPutawayTrip?: PutawayTrip;
  myPackingSession?: PackingSession;
  myShift?: Record<string, number>;
  /** Khoá thẻ đọc lỗi ở BE, cộng thẻ sai hình dạng khi parse ở FE. */
  failedSections: string[];
}
