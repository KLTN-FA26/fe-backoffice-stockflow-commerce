import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { createIdempotencyAttempt } from "@/lib/api/idempotency";
import { ApiError } from "@/lib/api/error";
import { confirmLineError } from "@/features/fulfillment/pick-line-errors";
import { useConfirmPickLine } from "@/features/fulfillment/pick-line-mutations";
import { confirmPickInputSchema } from "@/features/fulfillment/pick-line-schemas";
import { toast } from "@/components/shared/Toast";

import type { ConfirmField } from "@/features/fulfillment/pick-line-errors";
import type {
  ConfirmPickFormValues,
  ConfirmPickValues,
  PickLine,
} from "@/features/fulfillment/types";

export const EMPTY_CONFIRM: ConfirmPickFormValues = {
  locationCode: "",
  lpn: "",
};

/**
 * Form xác nhận một dòng (BE `POST …/pick-lines/{lineId}/confirmation`, docs 07 §4.2 bước 5): quét vị trí rồi LPN
 * của thùng — không có số lượng. react-hook-form + zod chỉ kiểm định dạng; đúng / sai so với dòng do BE quyết, lỗi
 * 409 gắn về đúng ô (`confirmLineError`). Dòng / task đã
 * đổi ở nơi khác → toast, dữ liệu tự tải lại (`withStaleRefetch`). `Idempotency-Key` theo nội dung: gửi lại
 * đúng nội dung (sau mất mạng / BE nhả claim) dùng lại key, sửa nội dung thì key mới.
 */
export function usePickLineConfirm({
  taskId,
  line,
  onConfirmed,
  onFieldError,
  initialLocation = "",
  resolveLine,
}: {
  taskId: string;
  line: PickLine;
  /** Vị trí đã quét ở dòng trước, cùng bin với dòng này — không bắt quét lại (BE vẫn kiểm khi gửi). */
  initialLocation?: string;
  onConfirmed: (line: PickLine) => void;
  /** BE trả lỗi gắn với một ô (sai vị trí / sai LPN) — màn đưa con trỏ về ô đó. */
  onFieldError?: (field: ConfirmField) => void;
  /**
   * Nhiều thùng cùng bin: LPN vừa quét thuộc dòng nào (còn chờ lấy) thì xác nhận dòng đó — picker lấy thùng nào trước
   * cũng được. Không khớp dòng nào → gửi theo `line`, BE trả sai LPN (BR-10).
   */
  resolveLine?: (lpn: string) => PickLine | undefined;
}) {
  const confirm = useConfirmPickLine();
  const [attempt] = useState(() => createIdempotencyAttempt());
  const [banner, setBanner] = useState<string | null>(null);
  // Tăng mỗi lần BE từ chối — ô quét chớp + đọc lại cả khi cùng một câu lỗi lặp lại
  const [errorSeq, setErrorSeq] = useState(0);
  const form = useForm<ConfirmPickFormValues, unknown, ConfirmPickValues>({
    resolver: zodResolver(confirmPickInputSchema),
    defaultValues: { ...EMPTY_CONFIRM, locationCode: initialLocation },
  });

  const submit = form.handleSubmit((values) => {
    // Chặn gửi chồng khi lần trước chưa xong (Enter + bấm nút cùng lúc)
    if (confirm.isPending) return;
    setBanner(null);
    const target = resolveLine?.(values.lpn) ?? line;
    const idempotencyKey = attempt.keyFor({ lineId: target.lineId, ...values });
    confirm.mutate(
      { taskId, lineId: target.lineId, values, idempotencyKey },
      {
        onSuccess: () => {
          attempt.reset();
          onConfirmed(target);
        },
        onError: (error) => {
          if (error instanceof ApiError) attempt.settle(error);
          else attempt.reset();
          const result = confirmLineError(error, target);
          if (result.field) {
            // Sai vị trí → xoá để quét lại vị trí; sai LPN → xoá để quét lại (R01: quét nhầm thùng của đơn khác)
            form.setValue(result.field, "");
            form.setError(result.field, { type: "server", message: result.message });
            setErrorSeq((n) => n + 1);
            onFieldError?.(result.field);
          } else if (result.stale) {
            toast.error(result.message);
          } else {
            setBanner(result.message);
          }
        },
      },
    );
  });

  return { form, submit, pending: confirm.isPending, banner, errorSeq };
}
