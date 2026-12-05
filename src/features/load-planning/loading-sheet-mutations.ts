/** PDF phiếu xếp hàng: gọi BE lấy file; nơi bấm chọn mở tab mới (`openFile`) hay lưu về (`saveFile`). Không đổi dữ liệu nên không invalidate gì (api-conventions §2.3). */

import { createMutation } from "@/lib/api/query-factory";

import { downloadLoadingSheet } from "./loading-sheet-api";

import type { DownloadedFile } from "@/lib/api/file-download";
import type { LoadingSheetInput } from "./loading-sheet-api";

export const useDownloadLoadingSheet = createMutation<LoadingSheetInput, DownloadedFile>(
  downloadLoadingSheet,
);
