/**
 * Mock — hình trả về của vòng mẫu in theo SKU (BE `ProductionSampleRoundController.RoundsResponse`) và hàng chờ "Việc mẫu
 * in" (`ProductionSampleQueueController.ItemResponse`), dựng từ `mock-production-sample-store`. Hàm thuần.
 */

import { roundsOf } from "./mock-production-sample-store";

import type {
  MockSampleMedia,
  MockSampleOrder,
  MockSampleRound,
} from "./mock-production-sample-store";

const DAY = 86_400_000;

export const latestOf = (rounds: readonly MockSampleRound[]) => rounds[rounds.length - 1];
export const isWaiting = (round: MockSampleRound | undefined) =>
  round !== undefined && round.lines.some((l) => l.result === null);

/** Kết quả của vòng: có khi mọi SKU đã trả lời — APPROVED nếu SKU nào cũng duyệt (BE: dẫn xuất). */
export function roundResult(round: MockSampleRound) {
  if (isWaiting(round)) return null;
  return round.lines.every((l) => l.result === "APPROVED") ? "APPROVED" : "REPRINT_REQUESTED";
}

const mediaView = ({ blob: _blob, ...media }: MockSampleMedia) => media;

function roundView(round: MockSampleRound) {
  const result = roundResult(round);
  const notes = round.lines.filter((l) => l.customerNote).map((l) => `${l.sku}: ${l.customerNote}`);
  const answeredAt = result
    ? (round.lines
        .map((l) => l.answeredAt ?? "")
        .sort()
        .at(-1) ?? null)
    : null;
  return {
    id: round.id,
    roundNo: round.roundNo,
    reprintReason: round.reprintReason,
    counted: round.reprintReason !== "PRINT_DEFECT",
    physicalSampleSentOn: round.physicalSampleSentOn,
    openedBy: round.openedBy,
    openedAt: round.openedAt,
    openedByName: "Điều phối sản xuất",
    result,
    customerNote: result && notes.length ? notes.join("\n") : null,
    answeredAt,
    media: round.media.map(mediaView),
    skus: round.lines.map((l) => ({
      productionOrderLineId: l.productionOrderLineId,
      sku: l.sku,
      answer: l.result,
      note: l.customerNote,
      answeredAt: l.answeredAt,
      media: round.media
        .filter(
          (m) => m.productionOrderLineId === l.productionOrderLineId || !m.productionOrderLineId,
        )
        .map(mediaView),
    })),
  };
}

/** BE `LineStateResponse.of`: vòng sau ghi đè vòng trước. */
function lineStates(order: MockSampleOrder, rounds: readonly MockSampleRound[]) {
  return order.lines.map((l) => {
    let state = "NOT_SHOWN";
    let approvedInRound: number | null = null;
    for (const round of rounds) {
      const answer = round.lines.find((x) => x.productionOrderLineId === l.id);
      if (!answer) continue;
      if (answer.result === "APPROVED") {
        state = "APPROVED";
        approvedInRound = round.roundNo;
      } else state = answer.result === null ? "PENDING" : "REPRINT_REQUESTED";
    }
    return { productionOrderLineId: l.id, sku: l.sku, cartons: l.cartons, state, approvedInRound };
  });
}

export function roundsView(order: MockSampleOrder) {
  const rounds = roundsOf(order.id);
  const counted = rounds.filter((r) => r.reprintReason !== "PRINT_DEFECT").length;
  const latest = latestOf(rounds);
  return {
    productionOrderId: order.id,
    code: order.code,
    status: order.status,
    sampleApprovalRequired: true,
    version: order.version,
    freeSampleRounds: order.freeSampleRounds,
    countedRounds: counted,
    freeRoundsExceeded: counted > order.freeSampleRounds,
    waitingRoundId: isWaiting(latest) ? latest?.id : null,
    rounds: rounds.map(roundView),
    lines: lineStates(order, rounds),
  };
}

export type MockQueueState =
  "NEEDS_ROUND" | "NEEDS_MEDIA" | "AWAITING_CUSTOMER" | "REPRINT_REQUESTED";

/** Ngăn của đơn trên hàng chờ (BE `ProductionSampleService#queue`); đơn đã duyệt đủ → không có ngăn. */
export function queueStateOf(order: MockSampleOrder): MockQueueState | null {
  const latest = latestOf(roundsOf(order.id));
  if (!latest) return order.status === "ACCEPTED" ? "NEEDS_ROUND" : null;
  if (order.status !== "SAMPLE_PENDING") return null;
  if (isWaiting(latest))
    return latest.lines.some(
      (line) =>
        line.result === null &&
        !latest.media.some(
          (m) => !m.productionOrderLineId || m.productionOrderLineId === line.productionOrderLineId,
        ),
    )
      ? "NEEDS_MEDIA"
      : "AWAITING_CUSTOMER";
  return roundResult(latest) === "REPRINT_REQUESTED" ? "REPRINT_REQUESTED" : null;
}

export function queueItem(order: MockSampleOrder, state: MockQueueState, now: number) {
  const latest = latestOf(roundsOf(order.id));
  const since =
    state === "NEEDS_ROUND"
      ? order.acceptedAt
      : state === "AWAITING_CUSTOMER" || state === "NEEDS_MEDIA"
        ? (latest?.openedAt ?? order.acceptedAt)
        : (latest?.lines
            .map((l) => l.answeredAt ?? "")
            .sort()
            .at(-1) ?? order.acceptedAt);
  return {
    productionOrderId: order.id,
    code: order.code,
    status: order.status,
    state,
    salesOrderId: order.salesOrderId,
    orderNumber: order.salesOrderNumber,
    customerId: order.customerId,
    customerName: order.customerName,
    workshopId: order.workshopId,
    workshopCode: order.workshopCode,
    workshopName: order.workshopName,
    receivingWarehouseId: order.receivingWarehouseId,
    needByDate: order.needByDate,
    roundId: latest?.id ?? null,
    roundNo: latest?.roundNo ?? null,
    waitingSince: since,
    daysWaiting: Math.max(0, Math.floor((now - new Date(since).getTime()) / DAY)),
    skuCount: order.lines.length,
    skus: (latest?.lines ?? []).map((l) => ({
      productionOrderLineId: l.productionOrderLineId,
      sku: l.sku,
      answer: l.result,
      hasMedia:
        latest?.media.some(
          (m) => !m.productionOrderLineId || m.productionOrderLineId === l.productionOrderLineId,
        ) ?? false,
    })),
  };
}
