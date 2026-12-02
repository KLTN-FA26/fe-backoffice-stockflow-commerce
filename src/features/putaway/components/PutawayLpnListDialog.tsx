"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { PUTAWAY_LABELS } from "@/constants";
import { lpnListErrorMessage } from "@/features/putaway/errors";
import { usePrintLpnList } from "@/features/putaway/mutations";

import { PrintPreviewDialog } from "@/components/shared/PrintPreviewDialog";

const L = PUTAWAY_LABELS.lpnList;

/**
 * In phiếu cất hàng cho các thùng `lpns` (BE `lpn-list`): mở là tạo file luôn, xong thì bản in mở toàn màn hình
 * (`PrintPreviewDialog`) với In / Tải xuống. Lỗi (ngoài kho, thùng đã đóng, quá 500 thùng…) hiện trong hộp, có Tạo lại.
 */
export function PutawayLpnListDialog({
  lpns,
  onClose,
}: {
  lpns: readonly string[];
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pdf, setPdf] = useState<{ url: string; fileName: string } | null>(null);
  const started = useRef(false);
  const { mutate, isPending } = usePrintLpnList();

  // Một blob URL cho mỗi file; thu hồi khi tạo lại hoặc đóng
  useEffect(() => (pdf ? () => URL.revokeObjectURL(pdf.url) : undefined), [pdf]);

  const generate = useCallback(() => {
    setError(null);
    mutate(lpns, {
      onSuccess: ({ blob, fileName }) => setPdf({ url: URL.createObjectURL(blob), fileName }),
      onError: (failure) => setError(lpnListErrorMessage(failure)),
    });
  }, [mutate, lpns]);

  // Bấm "In phiếu cất hàng" là muốn in: tạo file đúng một lần khi mở
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    generate();
  }, [generate]);

  return (
    <PrintPreviewDialog
      labels={L}
      description={L.description(lpns.length)}
      summary={L.summary(lpns.length)}
      file={pdf}
      isPending={isPending}
      error={error}
      onGenerate={generate}
      onClose={onClose}
    />
  );
}
