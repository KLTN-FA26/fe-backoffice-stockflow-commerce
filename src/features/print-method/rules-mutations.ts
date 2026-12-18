/**
 * Mutation ngoại lệ theo quy cách (api-conventions §2.3): ngoại lệ đổi thì lựa chọn in của quy cách đổi → làm mới gốc
 * `product-print-methods` (kết quả tra, ngoại lệ) và lựa chọn in màn duyệt đọc (`design-print-choices`).
 */

import { PRINT_RULES_LABELS as R } from "@/constants";

import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { isStalePrintMethodError } from "./errors";
import { printMethodKeys } from "./queries";
import { deleteVariantRule, saveVariantRule } from "./rules-api";

const ROOT = [printMethodKeys.all, ["design-print-choices"] as const];
const base = { invalidate: ROOT, showErrorToast: false } as const;

export const useSaveVariantRule = withStaleRefetch(
  createMutation(saveVariantRule, { ...base, successMessage: R.saved }),
  ROOT,
  isStalePrintMethodError,
);

export const useDeleteVariantRule = withStaleRefetch(
  createMutation(deleteVariantRule, { ...base, successMessage: R.deleted }),
  ROOT,
  isStalePrintMethodError,
);
