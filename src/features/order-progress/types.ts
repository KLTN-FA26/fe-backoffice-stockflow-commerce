/** Kiểu của tiến độ đơn — suy ra từ zod (`schemas.ts`), không khai báo tay. */

import type { z } from "zod";

import type { OrderProgressView } from "@/constants/labels-order-progress";
import type { PaginatedResponse } from "@/lib/api/query-factory";
import type {
  productionOrderProgressDto,
  progressAlertDto,
  progressLineDto,
  latestSampleRoundDto,
  progressRowDto,
  progressSampleMediaDto,
  sampleRoundWaitingDto,
} from "./schemas";

export type ProgressRow = z.infer<typeof progressRowDto>;
export type ProgressLine = z.infer<typeof progressLineDto>;
export type ProductionOrderProgress = z.infer<typeof productionOrderProgressDto>;
export type SampleRoundWaiting = z.infer<typeof sampleRoundWaitingDto>;
export type ProgressAlert = z.infer<typeof progressAlertDto>;
export type LatestSampleRound = z.infer<typeof latestSampleRoundDto>;
export type ProgressSampleMedia = z.infer<typeof progressSampleMediaDto>;

/** Trang các đợt (phân trang chuẩn) + số đơn khác nhau của mọi dòng khớp. */
export type ProductionProgressPage = PaginatedResponse<ProgressRow> & { orderCount: number };

/** Tham số BE `GET /production-progress` — tên và giá trị trùng tham số URL của màn. */
export interface ProductionProgressParams {
  view?: OrderProgressView;
  responsibleToMe?: boolean;
  customerId?: string;
  salesOrderId?: string;
  page: number;
  size: number;
}
