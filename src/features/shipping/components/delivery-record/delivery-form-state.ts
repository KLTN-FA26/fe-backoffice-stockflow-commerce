/**
 * Phần chung của hai hộp thoại ghi kết quả giao: "Nhập thay kết quả giao" (P5, `useDeliveryRecordForm`) và "Sửa kết quả giao"
 * (P6, `useOutcomeCorrectionForm`). Hai form cùng tên trường (`deliveryFieldsShape`) nên các ô kết quả, từng thùng và sự cố đọc
 * form qua `FormProvider` (`useFormContext<DeliveryFormFields>()`), phần còn lại nhận qua `DeliveryFormState`.
 */

import type { DeliveryRecordFailureReason, DeliveryResult } from "@/constants";
import type { DeliveryRecordFormInput, ShipmentCarton } from "@/features/shipping/types";

/** Trường chung của hai form (không gồm ô lý do riêng của từng hộp thoại). */
export type DeliveryFormFields = Omit<DeliveryRecordFormInput, "onBehalfNote">;

export type UploadPath =
  | "podUploadIds"
  | "evidenceUploadIds"
  | `cartons.${number}.photoUploadIds`
  | `incidents.${number}.photoUploadIds`;

export type UploadsHandler = (
  key: string,
  path: UploadPath,
) => (uploadIds: string[], busy: boolean, unmounting?: boolean) => void;

export interface DeliveryFormState {
  /** Kết quả được chọn: nhập thay — cả ba; sửa kết quả — chỉ chiều 09 §5.1 cho phép. */
  results: readonly DeliveryResult[];
  result: DeliveryResult | undefined;
  failureReason: DeliveryRecordFailureReason | undefined;
  cartons: readonly ShipmentCarton[];
  cartonsQuery: { isPending: boolean; isError: boolean };
  cartonValues: DeliveryFormFields["cartons"];
  incidentFields: readonly { id: string }[];
  removeIncident: (index: number) => void;
  /** Thùng thiếu / hư còn thiếu sự cố (BR-53). */
  uncovered: readonly string[];
  labelOf: (packageId: string) => string | undefined;
  pickResult: (next: DeliveryResult) => void;
  pickReason: (next: DeliveryRecordFailureReason) => void;
  addIncident: () => void;
  onUploads: UploadsHandler;
}
