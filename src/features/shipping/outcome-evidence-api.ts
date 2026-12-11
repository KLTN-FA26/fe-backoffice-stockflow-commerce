/**
 * Shipping — bằng chứng của kết quả giao (✅ chốt lại 04/12/2026, docs 09 §4.3 bước 2 và 5, BR-28; BE
 * `DeliveryOutcomeEvidenceController`). Luồng: xin đường tải cho từng file (`…/delivery-outcome/uploads` khi ghi nhận đã
 * giao — `fulfillment-delivery-outcomes:UPDATE`; `…/delivery-outcome-correction/uploads` khi sửa kết quả —
 * `fulfillment-delivery-corrections:UPDATE`) → PUT thẳng lên kho → gửi các `uploadId` trong `evidenceUploadIds` của lệnh
 * ghi nhận / sửa: BE lưu kết quả và file trong cùng một giao dịch. Đọc lịch sử sửa kèm file bằng
 * `fulfillment-shipments:READ`.
 */

import { api } from "@/lib/api/client";
import { uploadFileDirect, uploadSlotSchema } from "@/lib/api/direct-upload";

import { beDownloadLinkSchema } from "./attached-files-schemas";
import { beOutcomeCorrectionListSchema } from "./outcome-evidence-schemas";
import { SHIPMENTS_PATH } from "./shipment-api";

import type { DeliveryUploadKind } from "@/constants";
import type { DirectUploadProgress } from "@/lib/api/direct-upload";
import type { OutcomeCorrection } from "./outcome-evidence-schemas";

/** Bằng chứng cho lần ghi nhận đã giao, hay cho lần sửa kết quả (khác quyền xin đường tải). */
export type OutcomeEvidencePurpose = "outcome" | "correction";

const shipmentBase = (shipmentId: string) => `${SHIPMENTS_PATH}/${encodeURIComponent(shipmentId)}`;
const UPLOAD_PATH: Record<OutcomeEvidencePurpose, string> = {
  outcome: "delivery-outcome/uploads",
  correction: "delivery-outcome-correction/uploads",
};

export interface UploadOutcomeEvidenceInput {
  shipmentId: string;
  purpose: OutcomeEvidencePurpose;
  /** Hợp đồng P5: loại file của kết quả giao (POD / ảnh thất bại / ảnh thùng / ảnh sự cố); sửa kết quả không gửi. */
  kind?: DeliveryUploadKind;
  file: File;
  signal?: AbortSignal;
  onProgress?: (progress: DirectUploadProgress) => void;
}

/** Tải một file lên kho, trả `uploadId` để gửi kèm kết quả. Chưa gắn vào lô cho tới khi kết quả được lưu. */
export function uploadOutcomeEvidence({
  shipmentId,
  purpose,
  kind,
  file,
  signal,
  onProgress,
}: UploadOutcomeEvidenceInput): Promise<string> {
  return uploadFileDirect({
    file,
    signal,
    onProgress,
    declare: async (declaration, abort) => {
      const { data } = await api.post<unknown>(
        `${shipmentBase(shipmentId)}/${UPLOAD_PATH[purpose]}`,
        kind ? { ...declaration, kind } : declaration,
        { signal: abort },
      );
      return uploadSlotSchema.parse(data);
    },
  });
}

/** Các lần sửa tay kết quả giao của lô, cũ trước, mỗi lần kèm file bằng chứng. */
export async function listOutcomeCorrections(
  shipmentId: string,
  signal?: AbortSignal,
): Promise<OutcomeCorrection[]> {
  const { data } = await api.get<unknown>(
    `${shipmentBase(shipmentId)}/delivery-outcome-corrections`,
    { signal },
  );
  return beOutcomeCorrectionListSchema.parse(data);
}

/**
 * Link tải ngắn hạn của một file bằng chứng: sửa thành "đã giao" thì file là biên bản giao nhận (`…/pod-files/…`), sửa
 * thành "giao thất bại" thì file nằm ở lần sửa (`…/delivery-outcome-corrections/{id}/files/…`).
 */
export async function getOutcomeEvidenceLink(
  shipmentId: string,
  correctionId: string,
  file: { fileId: string; proofOfDelivery: boolean },
): Promise<string> {
  const id = encodeURIComponent(file.fileId);
  const path = file.proofOfDelivery
    ? `${shipmentBase(shipmentId)}/pod-files/${id}/download-url`
    : `${shipmentBase(shipmentId)}/delivery-outcome-corrections/${encodeURIComponent(correctionId)}/files/${id}/download-url`;
  const { data } = await api.get<unknown>(path);
  return beDownloadLinkSchema.parse(data).url;
}
