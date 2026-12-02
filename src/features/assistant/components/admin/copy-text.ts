import { CLIPBOARD_LABELS } from "@/constants";
import { ASSISTANT_TOAST_MESSAGES } from "@/constants/labels-assistant";

import { toast } from "@/components/shared/Toast";

/**
 * Sao chép một đoạn chữ dài (ca kiểm thử JSON) vào bộ nhớ tạm — cùng cách của `CopyButton` / `CopyTextButton`: trình
 * duyệt không có clipboard (trang không bảo mật, bị chặn) → báo lỗi, không im lặng.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (!navigator.clipboard) throw new Error("clipboard unavailable");
    await navigator.clipboard.writeText(text);
    toast.success(ASSISTANT_TOAST_MESSAGES.copied);
    return true;
  } catch {
    toast.error(CLIPBOARD_LABELS.failed);
    return false;
  }
}
