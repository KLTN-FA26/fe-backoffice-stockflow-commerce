/**
 * Mock routes — vòng mẫu in theo SKU (D137; BE `ProductionSampleRoundController`, `SampleRounds#open` / `#addMedia`), hàng
 * chờ "Việc mẫu in" (`GET /production-orders/sample-queue`). Đăng ký TRƯỚC module đơn: `/production-orders/sample-queue`
 * phải khớp trước `/production-orders/:id`.
 */

import { PRODUCTION_LIMITS } from "@/constants/production";
import { SAMPLE_QUEUE_STATES } from "@/constants/production-samples";

import { paginatePage, registerMockRoute } from "./mock-adapter";
import {
  roundsOf,
  sampleOrderOf,
  sampleOrders,
  sampleUploads,
  saveRounds,
} from "./mock-production-sample-store";
import {
  isWaiting,
  latestOf,
  queueItem,
  queueStateOf,
  roundsView,
} from "./mock-production-sample-view";
import { bodyOf, fail, ok, pathParams, queryOf, text } from "./mock-route-utils";
import { ensureMockSampleOrders, findMockProductionOrder } from "./mock-routes-orders-actions";

import type {
  MockSampleMedia,
  MockSampleOrder,
  MockSampleRound,
} from "./mock-production-sample-store";
import type { AxiosRequestConfig } from "axios";

const BASE = "/production-orders/:id/sample-rounds";
const QUEUE_STATES = SAMPLE_QUEUE_STATES;
const invalid = (message: string, field = "uploadIds") =>
  fail(400, "VALIDATION_FAILED", "Invalid request data", [{ field, message }]);
const lineNotFound = () =>
  fail(404, "SAMPLE_ROUND_LINE_NOT_FOUND", "This SKU is not in the print sample round");
const statusInvalid = (message: string) => fail(409, "PRODUCTION_ORDER_STATUS_INVALID", message);
const strings = (value: unknown): (string | null)[] | null =>
  Array.isArray(value) ? value.map((v) => (typeof v === "string" && v ? v : null)) : null;

async function sampleOrder(config: AxiosRequestConfig) {
  const id = pathParams(config).id ?? "";
  if (!(await findMockProductionOrder(id)))
    return { refused: fail(404, "PRODUCTION_ORDER_NOT_FOUND", `No production order ${id}`) };
  // Bản gốc trong store: mở vòng 1 đổi trạng thái của chính đơn này
  const order = sampleOrderOf(id);
  return order
    ? { order }
    : {
        refused: fail(409, "PRODUCTION_ORDER_SAMPLE_NOT_REQUIRED", "No print sample to approve"),
      };
}

/**
 * Tệp đã tải + SKU từng tệp (BE `requireMedia` + `requireLinesShown`): 1–10 tệp; `productionOrderLineIds` cùng độ dài,
 * chỉ được bỏ khi đơn một SKU; mỗi SKU phải nằm trong `shown`.
 */
function mediaOf(order: MockSampleOrder, body: Record<string, unknown>, shown: readonly string[]) {
  const uploadIds = strings(body.uploadIds) ?? [];
  if (uploadIds.length === 0) return { refused: invalid("Upload at least one photo or video") };
  if (uploadIds.length > PRODUCTION_LIMITS.mediaPerUploadMax)
    return { refused: invalid(`At most ${PRODUCTION_LIMITS.mediaPerUploadMax} files at a time`) };
  const given = strings(body.productionOrderLineIds);
  const single = order.lines.length === 1 ? (order.lines[0]?.id ?? null) : null;
  const lineIds = given ?? uploadIds.map(() => single);
  if (lineIds.length !== uploadIds.length || lineIds.some((l) => l === null))
    return { refused: invalid("Each file names the SKU it shows", "productionOrderLineIds") };
  if (lineIds.some((l) => !shown.includes(l ?? ""))) return { refused: lineNotFound() };
  const media: MockSampleMedia[] = [];
  for (const [i, uploadId] of uploadIds.entries()) {
    const upload = uploadId ? sampleUploads.get(uploadId) : undefined;
    if (!upload || upload.orderId !== order.id)
      return { refused: invalid("The stored file is not the declared one") };
    media.push({
      id: `${uploadId}-M`,
      fileName: upload.fileName,
      contentType: upload.contentType,
      sizeBytes: upload.sizeBytes,
      video: upload.contentType.startsWith("video/"),
      uploadedAt: new Date().toISOString(),
      productionOrderLineId: lineIds[i] ?? null,
      blob: upload.blob ?? undefined,
    });
  }
  return { media };
}

function openRound(order: MockSampleOrder, body: Record<string, unknown>) {
  const rounds = roundsOf(order.id);
  const latest = latestOf(rounds);
  const reason = text(body.reprintReason) || null;
  let shown: { id: string; sku: string }[];
  if (!latest) {
    if (order.status !== "ACCEPTED") return statusInvalid("The first sample follows acceptance");
    if (reason) return invalid("Round 1 is no reprint", "reprintReason");
    shown = order.lines.map((l) => ({ id: l.id, sku: l.sku }));
  } else {
    if (order.status !== "SAMPLE_PENDING") return statusInvalid("The sample is not pending");
    if (isWaiting(latest) || latest.lines.every((l) => l.result === "APPROVED"))
      return fail(409, "SAMPLE_ROUND_NOT_OPENABLE", "A new round follows a reprint request");
    if (reason !== "PRINT_DEFECT" && reason !== "CUSTOMER_CHANGE")
      return invalid("A reprinted round says why", "reprintReason");
    shown = latest.lines
      .filter((l) => l.result === "REPRINT_REQUESTED")
      .map((l) => ({ id: l.productionOrderLineId, sku: l.sku }));
  }
  const picked = mediaOf(
    order,
    body,
    shown.map((l) => l.id),
  );
  if (picked.refused) return picked.refused;
  const round: MockSampleRound = {
    id: `${order.id}-R${rounds.length + 1}`,
    roundNo: rounds.length + 1,
    reprintReason: latest ? (reason as MockSampleRound["reprintReason"]) : null,
    physicalSampleSentOn: text(body.physicalSampleSentOn) || null,
    openedBy: "mock-user",
    openedAt: new Date().toISOString(),
    lines: shown.map((l) => ({
      productionOrderLineId: l.id,
      sku: l.sku,
      result: null,
      customerNote: null,
      answeredAt: null,
    })),
    media: picked.media,
  };
  saveRounds(order.id, [...rounds, round]);
  if (!latest) order.status = "SAMPLE_PENDING";
  return ok(roundsView(order), 201);
}

function addMedia(order: MockSampleOrder, roundId: string, body: Record<string, unknown>) {
  const round = roundsOf(order.id).find((r) => r.id === roundId);
  if (!round) return fail(404, "SAMPLE_ROUND_NOT_FOUND", "No such print sample round");
  if (!isWaiting(round)) return fail(409, "SAMPLE_ROUND_ANSWERED", "The round was answered");
  const answered = round.lines.filter((l) => l.result !== null).map((l) => l.productionOrderLineId);
  if ((strings(body.productionOrderLineIds) ?? []).some((l) => answered.includes(l ?? "")))
    return fail(409, "SAMPLE_ROUND_ANSWERED", "That SKU was answered already");
  const waiting = round.lines.filter((l) => l.result === null).map((l) => l.productionOrderLineId);
  const picked = mediaOf(order, body, waiting);
  if (picked.refused) return picked.refused;
  round.media.push(...picked.media);
  // BE SampleRounds#addMedia trả 200 (không tạo tài nguyên mới, chỉ thêm tệp vào vòng đang chờ)
  return ok(roundsView(order));
}

function registerRoundRoutes(): void {
  registerMockRoute("GET", BASE, async (config) => {
    const { order, refused } = await sampleOrder(config);
    return refused ?? ok(roundsView(order));
  });
  registerMockRoute("POST", `${BASE}/uploads`, async (config) => {
    const { order, refused } = await sampleOrder(config);
    if (refused) return refused;
    const body = bodyOf(config);
    const uploadId = `print-sample-${sampleUploads.size + 1}-${Date.now()}`;
    const contentType = text(body.contentType);
    sampleUploads.set(uploadId, {
      orderId: order.id,
      fileName: text(body.fileName),
      contentType,
      sizeBytes: Number(body.sizeBytes) || 0,
      blob: null,
      roundId: null,
    });
    const slot = {
      uploadId,
      method: "PUT",
      url: `/__mock-storage/print-samples/${uploadId}`,
      headers: { "Content-Type": contentType },
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    };
    return ok(slot, 201);
  });
  registerMockRoute("PUT", "/__mock-storage/print-samples/:uploadId", (config) => {
    const upload = sampleUploads.get(pathParams(config).uploadId ?? "");
    if (!upload) return fail(403, "SIGNATURE_MISMATCH", "Request signature does not match");
    const data: unknown = config.data;
    upload.blob = data instanceof Blob ? data : new Blob([]);
    return { status: 200, data: null, headers: {} };
  });
  registerMockRoute("POST", BASE, async (config) => {
    const { order, refused } = await sampleOrder(config);
    return refused ?? openRound(order, bodyOf(config));
  });
  registerMockRoute("POST", `${BASE}/:roundId/media`, async (config) => {
    const { order, refused } = await sampleOrder(config);
    return refused ?? addMedia(order, pathParams(config).roundId ?? "", bodyOf(config));
  });
  registerMockRoute("PUT", `${BASE}/:roundId/physical-sample`, async (config) => {
    const { order, refused } = await sampleOrder(config);
    if (refused) return refused;
    const round = roundsOf(order.id).find((r) => r.id === pathParams(config).roundId);
    if (!round) return fail(404, "SAMPLE_ROUND_NOT_FOUND", "No such print sample round");
    if (!isWaiting(round)) return fail(409, "SAMPLE_ROUND_ANSWERED", "The round was answered");
    const sentOn = text(bodyOf(config).sentOn);
    if (!sentOn) return invalid("A day is required", "sentOn");
    round.physicalSampleSentOn = sentOn;
    return ok(roundsView(order));
  });
  registerMockRoute("GET", `${BASE}/:roundId/media/:mediaId/view-url`, async (config) => {
    const { order, refused } = await sampleOrder(config);
    if (refused) return refused;
    const { roundId, mediaId } = pathParams(config);
    const media = roundsOf(order.id)
      .find((r) => r.id === roundId)
      ?.media.find((m) => m.id === mediaId);
    if (!media) return fail(404, "SAMPLE_MEDIA_NOT_FOUND", "No such photo or video");
    const url =
      media.blob && typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(media.blob)
        : `data:image/svg+xml,${encodeURIComponent(placeholder(media.fileName))}`;
    return ok({ url, expiresAt: new Date(Date.now() + 5 * 60_000).toISOString() });
  });
}

/** Ảnh giả của mẫu đã gieo (không có byte thật). */
const placeholder = (name: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="100%" height="100%" fill="#e8eef5"/><text x="50%" y="50%" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#4a5a6a">${name}</text></svg>`;

function registerQueueRoute(): void {
  // BE ProductionSampleQueueController: production-orders:READ; lọc theo ngăn và khách
  registerMockRoute("GET", "/production-orders/sample-queue", async (config) => {
    await ensureMockSampleOrders();
    const params = queryOf(config);
    // BE: `state` vắng = mọi trạng thái (ngăn "Tất cả")
    const state = params.get("state");
    if (state !== null && !(QUEUE_STATES as readonly string[]).includes(state))
      return invalid(
        "state is NEEDS_ROUND, NEEDS_MEDIA, AWAITING_CUSTOMER or REPRINT_REQUESTED",
        "state",
      );
    const customerId = params.get("customerId");
    const now = Date.now();
    const items = sampleOrders()
      .flatMap((order) => {
        const orderState = queueStateOf(order);
        return orderState && (state === null || orderState === state)
          ? [{ order, orderState }]
          : [];
      })
      .filter(({ order }) => !customerId || order.customerId === customerId)
      .sort((a, b) => a.order.needByDate.localeCompare(b.order.needByDate))
      .map(({ order, orderState }) => queueItem(order, orderState, now));
    const page = Math.max(0, Number(params.get("page")) || 0);
    const size = Math.max(1, Number(params.get("size")) || 20);
    return ok(paginatePage(items, page, size));
  });
}

export function registerProductionSampleMockRoutes(): void {
  registerQueueRoute();
  registerRoundRoutes();
}
