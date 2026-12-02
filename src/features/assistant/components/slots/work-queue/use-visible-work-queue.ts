"use client";

import { ASSISTANT_ERROR_CODES, ASSISTANT_PERMISSIONS } from "@/constants/assistant";

import { useAssistantGate } from "../../../gate";
import { useWorkQueue } from "../../../queries";
import { errorCodeOf, isForbidden } from "../../../selectors";

/**
 * Hàng việc (contract §3.1) cùng quyết định "có vẽ khối không". Cờ `ASSISTANT_UI` tắt hoặc thiếu quyền → không gọi mạng.
 * Ẩn khi: 403; kho lạ / không được giao (404 `WAREHOUSE_NOT_FOUND`); không section nào (người dùng không có quyền màn nào).
 */
export function useVisibleWorkQueue(warehouse: string | null) {
  // Backend phải re-check: `@RequiresPermission(assistant-conversations:READ)`, mỗi section theo quyền màn của nó
  const enabled = useAssistantGate(ASSISTANT_PERMISSIONS.conversationsRead);
  const query = useWorkQueue(warehouse, enabled);
  const hidden =
    !enabled ||
    (query.isError &&
      (isForbidden(query.error) ||
        errorCodeOf(query.error) === ASSISTANT_ERROR_CODES.warehouseNotFound)) ||
    (query.isSuccess && query.data.sections.length === 0);
  return { query, hidden };
}
