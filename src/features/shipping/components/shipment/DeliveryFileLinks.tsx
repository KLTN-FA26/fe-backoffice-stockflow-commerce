"use client";

import { useState } from "react";
import { Download } from "lucide-react";

import { DELIVERY_RECORD_LABELS as L } from "@/constants";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import { fileTypeLabel, openDownloadLink } from "../../attached-files";
import { getDeliveryFileLink } from "../../delivery-record-api";

import type { DeliveryFileOwner } from "../../delivery-record-api";
import type { DeliveryFile } from "../../types";

/**
 * Danh sách file của kết quả giao / sự cố (POD, ảnh giao thất bại, ảnh thùng, ảnh sự cố): tên + loại + nút tải (link ngắn hạn
 * xin lúc bấm). Chỉ nhân viên xem — khách không thấy POD, ảnh, sự cố (docs 09 §2). Rỗng → không vẽ gì.
 */
export function DeliveryFileLinks({
  owner,
  files,
  compact = false,
}: {
  owner: DeliveryFileOwner;
  files: readonly DeliveryFile[];
  /** Trong ô bảng: chỉ nút tải, không tên file. */
  compact?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (files.length === 0) return null;
  const download = (file: DeliveryFile) => {
    setFailed(false);
    getDeliveryFileLink(owner, file.fileId)
      .then(openDownloadLink)
      .catch(() => setFailed(true));
  };
  return (
    <div className="min-w-0">
      <ul className={compact ? "flex flex-wrap gap-1" : "space-y-1"}>
        {files.map((file) => (
          <li key={file.fileId} className="flex min-w-0 items-center gap-2 text-[0.8125rem]">
            {!compact && (
              <>
                <span className="text-ink-primary min-w-0 flex-1 truncate">{file.fileName}</span>
                <span className="text-ink-tertiary shrink-0 text-xs">
                  {fileTypeLabel(file.contentType)}
                </span>
              </>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => download(file)}
              aria-label={L.download(file.fileName)}
              title={file.fileName}
            >
              <Download className="size-4" aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
      {failed && <Notice tone="danger">{L.downloadFailed}</Notice>}
    </div>
  );
}
