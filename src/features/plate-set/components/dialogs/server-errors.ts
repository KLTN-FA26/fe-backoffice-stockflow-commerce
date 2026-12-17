import { plateSetErrorMessage, plateSetFieldErrors } from "../../errors";

import type { FieldValues, Path, UseFormReturn } from "react-hook-form";

/**
 * Lỗi BE của một hộp thoại: lỗi theo ô đặt dưới ô cùng tên (chỉ ô form có), câu chung ở chân hộp thoại. Trả câu chung.
 */
export function showServerError<T extends FieldValues>(
  form: Pick<UseFormReturn<T>, "setError" | "getValues">,
  error: unknown,
  message: (error: unknown) => string = plateSetErrorMessage,
): string {
  const values = form.getValues();
  for (const [field, message] of Object.entries(plateSetFieldErrors(error))) {
    if (field in values) form.setError(field as Path<T>, { type: "server", message });
  }
  return message(error);
}
