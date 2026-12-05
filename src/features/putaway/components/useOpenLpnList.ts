"use client";

import { toast } from "sonner";

import { PUTAWAY_LABELS } from "@/constants";
import { openBlob } from "@/lib/files/open-blob";
import { lpnListErrorMessage } from "@/features/putaway/errors";
import { usePrintLpnList } from "@/features/putaway/mutations";

/**
 * In phiếu cất hàng (BE `lpn-list`) ở tab mới: mở tab trống ngay trong lúc bấm (còn user gesture, không bị chặn popup),
 * tạo file xong thì đưa tab tới PDF. Lỗi → đóng tab, toast câu tiếng Việt. Tab bị chặn → `openBlob` (mở / tải xuống).
 */
export function useOpenLpnList() {
  const { mutate, isPending } = usePrintLpnList();

  const open = (lpns: readonly string[]) => {
    const tab = window.open("", "_blank");
    if (tab) tab.document.title = PUTAWAY_LABELS.lpnList.title;
    mutate(lpns, {
      onSuccess: ({ blob, fileName }) => {
        if (!tab || tab.closed) return openBlob(blob, fileName);
        const url = URL.createObjectURL(blob);
        tab.location.href = url;
        // Tab mới đọc xong blob thì thu hồi, như openBlob
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      },
      onError: (failure) => {
        tab?.close();
        toast.error(lpnListErrorMessage(failure));
      },
    });
  };

  return { open, isPending };
}
