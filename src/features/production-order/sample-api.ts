/**
 * Vòng mẫu in (kltn-docs 17 §4.3 bước 9) — BE `ProductionSampleRoundController`, base `/production-orders/{id}/sample-rounds`:
 *
 *   GET  …                          → SampleRounds                     (production-orders:READ)
 *   POST …/uploads {fileName, contentType, sizeBytes, sha256} → UploadSlot (:UPDATE; ảnh / MP4 / QuickTime / WebM ≤ 100 MB)
 *   POST … {uploadIds, productionOrderLineIds?, physicalSampleSentOn?, reprintReason?} → mở vòng (vòng 1: ACCEPTED →
 *        SAMPLE_PENDING; vòng sau chỉ gồm SKU khách gửi trả)
 *   POST …/{roundId}/media {uploadIds, productionOrderLineIds?} → thêm tệp cho SKU còn chờ của vòng đang chờ khách
 * D137: `productionOrderLineIds` = SKU (dòng Đơn sản xuất) từng tệp chụp, cùng thứ tự `uploadIds`; chỉ được bỏ khi đơn
 * có một SKU.
 *   PUT  …/{roundId}/physical-sample {sentOn}             → ghi ngày gửi mẫu vật
 *   GET  …/{roundId}/media/{mediaId}/view-url             → link xem vài phút (không log, không lưu)
 */

import { PRODUCTION_SAMPLE_API } from "@/constants";
import { api } from "@/lib/api/client";
import { uploadFileDirect } from "@/lib/api/direct-upload";

import { sampleQueuePageDto } from "./sample-queue-schemas";
import { sampleMediaLinkDto, sampleRoundsDto } from "./sample-schemas";

import type { DirectUploadProgress, UploadDeclaration } from "@/lib/api/direct-upload";
import type { ReprintReason, SampleQueueState } from "@/constants";
import type { SampleRounds } from "./sample-schemas";

const roundsPath = (orderId: string, tail = "") =>
  `/production-orders/${encodeURIComponent(orderId)}/sample-rounds${tail}`;

export async function getSampleRounds(
  orderId: string,
  signal?: AbortSignal,
): Promise<SampleRounds> {
  const { data } = await api.get<unknown>(roundsPath(orderId), { signal });
  return sampleRoundsDto.parse(data);
}

/** Bước 1–2 của tải tệp thẳng lên kho lưu trữ (`lib/api/direct-upload`); trả `uploadId` để gắn vào vòng. */
export function uploadSampleMedia(
  orderId: string,
  file: File,
  onProgress?: (progress: DirectUploadProgress) => void,
  signal?: AbortSignal,
): Promise<string> {
  return uploadFileDirect({
    file,
    signal,
    onProgress,
    declare: async (declaration: UploadDeclaration, declareSignal?: AbortSignal) => {
      const { data } = await api.post<unknown>(roundsPath(orderId, "/uploads"), declaration, {
        signal: declareSignal,
      });
      return data;
    },
  });
}

/** SKU của từng tệp — gửi khi có, bỏ khi rỗng (đơn một SKU, BE tự gắn). */
const lineIdsOf = (ids: readonly string[] | undefined) => (ids && ids.length ? ids : undefined);

export interface OpenRoundInput {
  orderId: string;
  uploadIds: string[];
  productionOrderLineIds?: string[];
  physicalSampleSentOn: string | null;
  reprintReason: ReprintReason | null;
}

export async function openSampleRound(input: OpenRoundInput): Promise<SampleRounds> {
  const { data } = await api.post<unknown>(roundsPath(input.orderId), {
    uploadIds: input.uploadIds,
    productionOrderLineIds: lineIdsOf(input.productionOrderLineIds),
    physicalSampleSentOn: input.physicalSampleSentOn ?? undefined,
    reprintReason: input.reprintReason ?? undefined,
  });
  return sampleRoundsDto.parse(data);
}

export interface RoundMediaInput {
  orderId: string;
  roundId: string;
  uploadIds: string[];
  productionOrderLineIds?: string[];
}

export async function addSampleMedia(input: RoundMediaInput): Promise<SampleRounds> {
  const { data } = await api.post<unknown>(
    roundsPath(input.orderId, `/${encodeURIComponent(input.roundId)}/media`),
    {
      uploadIds: input.uploadIds,
      productionOrderLineIds: lineIdsOf(input.productionOrderLineIds),
    },
  );
  return sampleRoundsDto.parse(data);
}

export interface PhysicalSampleInput {
  orderId: string;
  roundId: string;
  sentOn: string;
}

export async function recordPhysicalSample(input: PhysicalSampleInput): Promise<SampleRounds> {
  const { data } = await api.put<unknown>(
    roundsPath(input.orderId, `/${encodeURIComponent(input.roundId)}/physical-sample`),
    { sentOn: input.sentOn },
  );
  return sampleRoundsDto.parse(data);
}

export async function getSampleMediaLink(
  orderId: string,
  roundId: string,
  mediaId: string,
): Promise<string> {
  const { data } = await api.get<unknown>(
    roundsPath(
      orderId,
      `/${encodeURIComponent(roundId)}/media/${encodeURIComponent(mediaId)}/view-url`,
    ),
  );
  return sampleMediaLinkDto.parse(data).url;
}

export interface SampleQueueParams {
  /** Vắng = mọi trạng thái (ngăn "Tất cả") — BE `state` null. */
  state?: SampleQueueState;
  producerId?: string;
  customerId?: string;
  page: number;
  size: number;
}

/** BE `GET /production-orders/sample-queue` — lọc đơn vị chỉ gửi khi người xem có `production-dispatch:READ` (else 403). */
export async function listSampleQueue(params: SampleQueueParams, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(PRODUCTION_SAMPLE_API.queue, {
    params: {
      state: params.state || undefined,
      producerId: params.producerId || undefined,
      customerId: params.customerId || undefined,
      page: params.page,
      size: params.size,
    },
    signal,
  });
  return sampleQueuePageDto.parse(data);
}
