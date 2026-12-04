/** Fixture theo hợp đồng BE `SampleRounds` / `SampleRound` (`ProductionSampleRoundController`). */

import { COORDINATOR_ID, productionOrder } from "./production-order";

import type { SampleLine, SampleMedia, SampleRound, SampleRounds } from "../sample-schemas";

export function sampleRound(overrides: Partial<SampleRound> = {}): SampleRound {
  return {
    id: "round-1",
    roundNo: 1,
    counted: true,
    openedBy: COORDINATOR_ID,
    openedAt: "2026-11-18T03:00:00Z",
    media: [
      {
        id: "media-1",
        fileName: "mau-vong-1.jpg",
        contentType: "image/jpeg",
        sizeBytes: 204800,
        video: false,
        uploadedAt: "2026-11-18T03:00:00Z",
      },
    ],
    skus: [],
    ...overrides,
  };
}

export function sampleRounds(overrides: Partial<SampleRounds> = {}): SampleRounds {
  return {
    productionOrderId: productionOrder().id,
    code: productionOrder().code,
    status: "SAMPLE_PENDING",
    sampleApprovalRequired: true,
    version: 5,
    freeSampleRounds: 2,
    countedRounds: 1,
    freeRoundsExceeded: false,
    waitingRoundId: "round-1",
    rounds: [sampleRound()],
    lines: [],
    ...overrides,
  };
}

/** D137 — hai SKU của `productionOrder()`: CUS-TEE-001 (line-1), CUS-CUP-002 (line-2). */
export const SKU_LINES = [
  { productionOrderLineId: "line-1", sku: "CUS-TEE-001", name: "Áo thun in logo", cartons: 40 },
  { productionOrderLineId: "line-2", sku: "CUS-CUP-002", name: "Ly giấy 12oz", cartons: 25 },
] as const;

export function skuMedia(id: string, lineId: string | null): SampleMedia {
  return {
    id,
    fileName: `${id}.jpg`,
    contentType: "image/jpeg",
    sizeBytes: 102400,
    video: false,
    uploadedAt: "2026-11-18T03:00:00Z",
    productionOrderLineId: lineId,
  };
}

export const skuLine = (
  index: 0 | 1,
  state: SampleLine["state"],
  approvedInRound: number | null = null,
): SampleLine => ({ ...SKU_LINES[index], state, approvedInRound });

/**
 * Vòng 1 đã trả lời: line-1 duyệt, line-2 khách gửi trả (kèm một ảnh chung cũ) — đơn chờ mở vòng 2 cho line-2.
 */
export function reprintRequestedRounds(): SampleRounds {
  const common = skuMedia("media-common", null);
  const tee = skuMedia("media-tee", "line-1");
  const cup = skuMedia("media-cup", "line-2");
  return sampleRounds({
    waitingRoundId: null,
    rounds: [
      sampleRound({
        result: "REPRINT_REQUESTED",
        answeredAt: "2026-11-19T03:00:00Z",
        media: [common, tee, cup],
        skus: [
          {
            ...SKU_LINES[0],
            answer: "APPROVED",
            answeredAt: "2026-11-19T03:00:00Z",
            media: [tee, common],
          },
          {
            ...SKU_LINES[1],
            answer: "REPRINT_REQUESTED",
            note: "Logo lệch trái",
            answeredAt: "2026-11-19T03:00:00Z",
            media: [cup, common],
          },
        ],
      }),
    ],
    lines: [skuLine(0, "APPROVED", 1), skuLine(1, "REPRINT_REQUESTED")],
  });
}
