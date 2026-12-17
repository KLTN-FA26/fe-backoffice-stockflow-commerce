/**
 * Shipping — bằng chứng của kết quả giao (✅ chốt lại 04/12/2026, docs 09 §4.3 bước 2 và 5, BR-28; BE
 * `DeliveryOutcomeEvidenceController`). Luồng: xin đường tải cho từng file (`…/delivery-outcome/uploads` khi ghi nhận đã
 * giao — `fulfillment-delivery-outcomes:UPDATE`; `…/delivery-outcome-correction/uploads` khi sửa kết quả —
 * `fulfillment-delivery-corrections:UPDATE`) → PUT thẳng lên kho → gửi các `uploadId` trong `evidenceUploadIds` của lệnh
 * ghi nhận / sửa: BE lưu kết quả và file trong cùng một giao dịch. Hợp đồng P6: file của lần sửa kết quả cũng xin qua
 * `…/delivery-outcome/uploads` kèm `kind` (POD / FAILURE_EVIDENCE); lịch sử sửa đọc trong `ShipmentResponse.corrections[]`.
 */

import { api } from "@/lib/api/client";
import {
  deliveryUploadSlotSchema,
  uploadFileDirect,
  uploadSlotSchema,
} from "@/lib/api/direct-upload";

import { SHIPMENTS_PATH } from "./shipment-api";

import type { DeliveryUploadKind } from "@/constants";
import type { DirectUploadProgress } from "@/lib/api/direct-upload";

/** Bằng chứng cho lần ghi nhận đã giao, hay cho lần sửa kết quả (khác quyền xin đường tải). */
export type OutcomeEvidencePurpose = "outcome" | "correction";

const shipmentBase = (shipmentId: string) => `${SHIPMENTS_PATH}/${encodeURIComponent(shipmentId)}`;
const UPLOAD_PATH: Record<OutcomeEvidencePurpose, string> = {
  outcome: "delivery-outcome/uploads",
  correction: "delivery-outcome-correction/uploads",
};
/** Hai endpoint trả hai DTO khác tên trường: ghi nhận → `DeliveryUploadSlot` (`uploadUrl`), sửa → `UploadSlot` (`url`). */
const SLOT_SCHEMA = {
  outcome: deliveryUploadSlotSchema,
  correction: uploadSlotSchema,
} as const satisfies Record<OutcomeEvidencePurpose, unknown>;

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
      return SLOT_SCHEMA[purpose].parse(data);
    },
  });
}
