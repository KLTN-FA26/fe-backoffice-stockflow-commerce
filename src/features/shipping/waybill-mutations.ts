/** Shipping — mutations đặt xe hàng loạt từ file (docs 09 §4.4): xem trước và nhập file. */

import { TOAST_MESSAGES } from "@/constants";
import { createMutation } from "@/lib/api/query-factory";

import { importWaybillFile, previewWaybillImport } from "./waybill-api";
import { loadKeys } from "./queries";

import type { WaybillImport, WaybillImportFileInput, WaybillImportPreviewInput } from "./types";

const T = TOAST_MESSAGES.shipping;

/** Xem trước file: không ghi gì nên không làm mới gì; lỗi hiện inline ở màn nhập file. */
export const usePreviewWaybillImport = createMutation<WaybillImportPreviewInput, WaybillImport>(
  previewWaybillImport,
  {
    showErrorToast: false,
  },
);

/** Nhập file: nhiều chuyến được đặt xe cùng lúc → làm mới mọi thứ dưới chuyến xe (danh sách, chi tiết, biên bản). */
export const useImportWaybillFile = createMutation<WaybillImportFileInput, WaybillImport>(
  importWaybillFile,
  { invalidate: [loadKeys.all], successMessage: T.waybillImported, showErrorToast: false },
);
