/**
 * Mutation chất liệu in (api-conventions §2.3). Chất liệu đổi thì danh sách chất liệu (`print-materials`), loại sản
 * phẩm in (tên chất liệu của loại) và lịch sử quy tắc in đều đổi. Lỗi hiện trong hộp thoại → tắt toast lỗi mặc định.
 */

import { PRINT_MATERIAL_PAGE_LABELS as M } from "@/constants";

import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";
import { printMaterialKeys } from "@/lib/references/print-materials";

import { createMaterial, setMaterialStatus, updateMaterial } from "./material-api";
import { isStalePrintMethodError } from "./errors";
import { printMethodKeys, printProductTypeKeys } from "./queries";

const ROOT = [printMaterialKeys.all, printProductTypeKeys.all, printMethodKeys.all];
const base = { invalidate: ROOT, showErrorToast: false } as const;

export const useCreateMaterial = createMutation(createMaterial, {
  ...base,
  successMessage: M.created,
});

export const useUpdateMaterial = withStaleRefetch(
  createMutation(updateMaterial, { ...base, successMessage: M.saved }),
  ROOT,
  isStalePrintMethodError,
);

export const useSetMaterialStatus = withStaleRefetch(
  createMutation(setMaterialStatus, { ...base }),
  ROOT,
  isStalePrintMethodError,
);
