import { useRef, useState } from "react";

import { isIdempotencyReused, moveErrorView } from "./errors";
import { useCreateMove } from "./mutations";
import { useMoveRequestId } from "./use-move-request-id";

import type { MoveGroup } from "./selectors";
import type { MovedCarton } from "./types";

export interface MoveGroupFailure {
  toLocation: string;
  lpns: string[];
  detail: string;
  traceId?: string;
}

/**
 * Gửi bảng lệnh: mỗi vị trí đích một lệnh BE (BE nhận một `toLocation`), gửi lần lượt. "Tất cả hoặc không" (docs 11
 * BR-07) giữ trong từng lệnh: nhóm lỗi không chặn các nhóm sau. Nhóm thành công → `onMoved(lpns)` (bỏ khỏi bảng); nhóm lỗi
 * giữ lại để sửa và gửi lại. Mỗi nhóm một requestId theo (tập thùng, đích): gửi lại nhóm không đổi sau khi mất phản hồi
 * không chuyển hai lần; IDEMPOTENCY_KEY_REUSED → quên id, lần sau mang id mới.
 */
export function useMoveBatch(onMoved: (lpns: string[]) => void) {
  const mutation = useCreateMove();
  const requestId = useMoveRequestId();
  const [moved, setMoved] = useState<MovedCarton[]>([]);
  const [failures, setFailures] = useState<MoveGroupFailure[]>([]);
  const [pending, setPending] = useState(false);
  // `pending` is a render snapshot; this ref flips synchronously so a double click cannot send twice.
  const submitting = useRef(false);

  const submit = async (groups: readonly MoveGroup[]) => {
    if (submitting.current || groups.length === 0) return;
    submitting.current = true;
    setPending(true);
    setMoved([]);
    setFailures([]);
    const done: MovedCarton[] = [];
    const failed: MoveGroupFailure[] = [];
    for (const group of groups) {
      const input = { lpns: group.lpns, toLocation: group.toLocation };
      try {
        done.push(...(await mutation.mutateAsync({ input, requestId: requestId.idFor(input) })));
        requestId.forget(input);
        onMoved(group.lpns);
      } catch (error: unknown) {
        if (isIdempotencyReused(error)) requestId.forget(input);
        const view = moveErrorView(error);
        failed.push({
          ...group,
          detail: view.lpn ? `${view.lpn}: ${view.detail}` : view.detail,
          traceId: view.traceId,
        });
      }
    }
    setMoved(done);
    setFailures(failed);
    setPending(false);
    submitting.current = false;
  };

  return { submit, pending, moved, failures };
}
