/**
 * Shipping — mutations của bộ chứng từ bàn giao, biên bản PDF / Excel, Thử quét và "Gỡ lô khỏi xe" (SPEC 04/12/2026).
 * In bộ chứng từ ghi một lần in ở BE → làm mới chuyến để dòng "Đã in …" / "Chuyến đã đổi — in lại" hiện đúng; tải biên bản /
 * phiếu xuất kho không đổi dữ liệu. Lỗi hiện inline ở nơi bấm (người dùng lớn tuổi: không toast lỗi).
 */

import { useQueryClient } from "@tanstack/react-query";

import { saveFile } from "@/lib/api/file-download";
import { openFile } from "@/lib/files/open-blob";
import { createMutation } from "@/lib/api/query-factory";
import { TOAST_MESSAGES } from "@/constants";

import {
  downloadIssueVoucher,
  downloadManifestPdf,
  downloadManifestXlsx,
  previewLoadScan,
  printDocumentPack,
  removeShipmentsFromLoad,
} from "./handover-docs-api";
import { LOAD_LIST_KEY, LOAD_PLAN_ROOT_KEY, toastIfStale, withLoadCache } from "./mutations";
import { loadKeys, shipmentKeys } from "./queries";

import type { DownloadedFile } from "@/lib/api/file-download";
import type {
  Load,
  PrintDocumentPackInput,
  RemoveShipmentsInput,
  ScanPreview,
  ScanPreviewInput,
} from "./types";

const T = TOAST_MESSAGES.shipping;

/** `open` (mặc định): xem ở tab mới; `download`: lưu file về máy. */
export type PdfMode = "open" | "download";

/** Tên file dự phòng khi BE không gửi `Content-Disposition` — truyền vào từ nhãn (`UI_LABELS.shipping.pack`). */
export interface PackFileInput extends PrintDocumentPackInput {
  fallbackName: string;
  mode?: PdfMode;
}

/** In bộ chứng từ bàn giao: mở PDF ở tab mới (hoặc tải về) rồi tải lại chuyến (có `documentPack` mới). */
export function usePrintDocumentPack(options?: { onError?: (error: unknown) => void }) {
  const queryClient = useQueryClient();
  return usePrintBase({
    onSuccess: (file, input) => {
      (input.mode === "download" ? saveFile : openFile)(file);
      void queryClient.invalidateQueries({ queryKey: loadKeys.detail(input.loadId) });
      void queryClient.invalidateQueries({ queryKey: LOAD_LIST_KEY });
    },
    onError: (error, input) => {
      // Lỗi trạng thái cũ / thiếu thông tin: tải lại chuyến để dòng "Thiếu …" đúng
      void queryClient.invalidateQueries({ queryKey: loadKeys.detail(input.loadId) });
      options?.onError?.(error);
    },
  });
}

const usePrintBase = createMutation<PackFileInput, DownloadedFile>(
  (input) => printDocumentPack(input, input.fallbackName),
  { successMessage: T.packPrinted, showErrorToast: false },
);

export interface ManifestFileInput {
  loadId: string;
  fallbackName: string;
}

/** Biên bản PDF: nơi gọi truyền `onSuccess: openFile` (xem) hoặc `saveFile` (tải) cho từng lần bấm. */
export const useDownloadManifestPdf = createMutation<ManifestFileInput, DownloadedFile>(
  ({ loadId, fallbackName }) => downloadManifestPdf(loadId, fallbackName),
  { showErrorToast: false },
);

export const useDownloadManifestXlsx = createMutation<ManifestFileInput, DownloadedFile>(
  ({ loadId, fallbackName }) => downloadManifestXlsx(loadId, fallbackName),
  { showErrorToast: false, onSuccess: saveFile },
);

export interface IssueVoucherInput {
  loadId: string;
  orderId: string;
  fallbackName: string;
}

export const useDownloadIssueVoucher = createMutation<IssueVoucherInput, DownloadedFile>(
  ({ loadId, orderId, fallbackName }) => downloadIssueVoucher(loadId, orderId, fallbackName),
  { showErrorToast: false },
);

/** "Thử quét": một lần hỏi, không cache, không ghi gì. */
export const usePreviewLoadScan = createMutation<ScanPreviewInput, ScanPreview>(previewLoadScan, {
  showErrorToast: false,
});

/**
 * "Gỡ lô khỏi xe": hộp thoại hiện lỗi inline; lỗi dữ liệu cũ vẫn toast (hộp thoại có thể đóng ngay khi tải lại). Lô rời kế
 * hoạch → làm mới kế hoạch xếp xe và lô giao.
 */
export const useRemoveShipmentsFromLoad = withLoadCache(
  createMutation<RemoveShipmentsInput, Load>(removeShipmentsFromLoad, {
    invalidate: [LOAD_LIST_KEY, LOAD_PLAN_ROOT_KEY, shipmentKeys.all],
    successMessage: T.shipmentRemoved,
    showErrorToast: false,
    onError: toastIfStale,
  }),
  (input) => input.loadId,
);
