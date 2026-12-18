/**
 * Mutation cách in + invalidation (api-conventions §2.3): mọi thay đổi làm mới `product-print-methods` (danh sách,
 * chi tiết) và các lựa chọn in màn duyệt đọc (`design-print-choices`) — luật in đổi thì đề xuất cũng đổi. Lỗi hiện
 * trong form → tắt toast lỗi mặc định.
 */

import { PRINT_METHOD_LABELS as L } from "@/constants";

import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { createPrintMethod, setPrintMethodStatus, updatePrintMethod } from "./api";
import { isStalePrintMethodError } from "./errors";
import { printMethodKeys } from "./queries";

/** Khoá các lựa chọn in của màn duyệt thiết kế (`features/design-review/print-choices.ts`) — cùng chuỗi, không import chéo. */
const PRINT_CHOICES_ROOT = ["design-print-choices"] as const;
const ROOT = [printMethodKeys.all, PRINT_CHOICES_ROOT];
const base = { invalidate: ROOT, showErrorToast: false } as const;

export const useCreatePrintMethod = createMutation(createPrintMethod, {
  ...base,
  successMessage: L.created,
});

export const useUpdatePrintMethod = withStaleRefetch(
  createMutation(updatePrintMethod, { ...base, successMessage: L.saved }),
  ROOT,
  isStalePrintMethodError,
);

export const useSetPrintMethodStatus = withStaleRefetch(
  createMutation(setPrintMethodStatus, { ...base }),
  ROOT,
  isStalePrintMethodError,
);
