import { useState } from "react";

import { UI_LABELS } from "@/constants";
import { loadPlanErrorMessage } from "@/features/load-planning/errors";
import { usePlanStep, useSetLoadPlanInputs } from "@/features/load-planning/mutations";

import type { SetInputsInput } from "@/features/load-planning/plan-types";

const D = UI_LABELS.loadPlan.dialog.editInputs;

/**
 * "Lưu và tính lại xe": PUT đầu vào rồi POST tính xếp xe ngay, dùng `version` BE trả sau khi lưu (không dùng bản đã
 * tải trước đó — lưu đã tăng version). Lưu lỗi: hộp thoại giữ nguyên, lỗi hiện trong hộp (`error`). Lưu xong mà tính
 * lỗi: đầu vào mới vẫn được giữ (kế hoạch ở bản nháp), hộp thoại đóng và lỗi báo ở đầu trang (`onNotice`) — không mất
 * lựa chọn, người dùng bấm "Tính xếp xe" để thử lại. Kiện không vừa xe nào không phải lỗi HTTP: BE vẫn trả kế hoạch đã
 * tính với kiện chưa xếp, trang chi tiết hiện khay "kiện chưa xếp" như mọi lần tính.
 */
export function useSaveAndRecalculate({
  onDone,
  onNotice,
}: {
  onDone: () => void;
  onNotice: (message: string | null) => void;
}) {
  const save = useSetLoadPlanInputs();
  const calculate = usePlanStep();
  // Cả hai bước là một lần chờ: `isPending` của từng mutation tắt giữa hai bước nên nút sẽ nháy bấm được
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(input: SetInputsInput) {
    setError(null);
    setRunning(true);
    try {
      let saved;
      try {
        saved = await save.mutateAsync(input);
      } catch (e: unknown) {
        setError(loadPlanErrorMessage(e));
        return;
      }
      try {
        await calculate.mutateAsync({
          kind: "calculate",
          loadPlanId: saved.loadPlanId,
          expectedVersion: saved.version,
        });
        onNotice(null);
      } catch (e: unknown) {
        onNotice(D.calcFailed(loadPlanErrorMessage(e)));
      }
      onDone();
    } finally {
      setRunning(false);
    }
  }

  return { run, running, error, setError };
}
