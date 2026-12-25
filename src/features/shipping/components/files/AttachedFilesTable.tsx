"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileText } from "lucide-react";

import { SHIPPING_FILE_LABELS } from "@/constants/shipping-files";
import { formatDateTime } from "@/lib/format/date";
import { Button } from "@/components/ui/button";

import { fileTypeLabel, formatFileSize, isImageContentType } from "../../attached-files";
import { useAttachedFileLink } from "../../attached-files-hooks";
import { MONO } from "../primitives";
import { ImageThumb } from "./ImageThumb";

import type { ShippingFileKind } from "@/constants/shipping-files";
import type { AttachedFilesTarget } from "../../attached-files";
import type { AttachedFile } from "../../attached-files-schemas";

const TH = "px-3 py-2 text-left font-semibold whitespace-nowrap";

/** Dòng đã hiện trên màn chưa (cuộn tới mới xin link ảnh). Không có IntersectionObserver (test) → coi là đã hiện. */
function useVisible<T extends Element>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const node = ref.current;
    if (visible || !node) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);
  return [ref, visible] as const;
}

/** Ảnh: ô nhỏ bấm để xem lớn (link lấy lười, lỗi thì rơi về biểu tượng file). Loại khác: biểu tượng file. */
function FileThumb({
  file,
  target,
  ownerId,
  onPreview,
}: {
  file: AttachedFile;
  target: AttachedFilesTarget;
  ownerId: string;
  onPreview: (file: AttachedFile) => void;
}) {
  const [ref, visible] = useVisible<HTMLButtonElement>();
  const isImage = isImageContentType(file.contentType);
  const link = useAttachedFileLink(target, ownerId, file.fileId, isImage && visible);
  if (!isImage) {
    return <FileText aria-hidden className="text-ink-tertiary mt-0.5 size-3.5 shrink-0" />;
  }
  return (
    <button
      ref={ref}
      type="button"
      aria-label={SHIPPING_FILE_LABELS.common.viewImage(file.fileName)}
      className="focus-visible:ring-brand/40 rounded-[var(--r-sm)] focus-visible:ring-[3px] focus-visible:outline-none"
      onClick={() => onPreview(file)}
    >
      <ImageThumb src={link.data?.url} />
    </button>
  );
}

function FileRow({
  file,
  target,
  ownerId,
  opening,
  onDownload,
  onPreview,
}: {
  file: AttachedFile;
  target: AttachedFilesTarget;
  ownerId: string;
  opening: boolean;
  onDownload: (file: AttachedFile) => void;
  onPreview: (file: AttachedFile) => void;
}) {
  const C = SHIPPING_FILE_LABELS.common;
  return (
    <tr className="border-border-default border-t align-top">
      <td className="text-ink-primary px-3 py-2 font-medium break-all">
        <span className="inline-flex items-start gap-2">
          <FileThumb file={file} target={target} ownerId={ownerId} onPreview={onPreview} />
          {file.fileName}
        </span>
      </td>
      <td className="text-ink-secondary px-3 py-2 whitespace-nowrap">
        {fileTypeLabel(file.contentType)}
      </td>
      <td className={`text-ink-secondary px-3 py-2 whitespace-nowrap ${MONO}`}>
        {formatFileSize(file.sizeBytes)}
      </td>
      <td className="text-ink-secondary px-3 py-2 whitespace-nowrap tabular-nums">
        {formatDateTime(file.uploadedAt)}
      </td>
      <td className="text-ink-secondary px-3 py-2 whitespace-nowrap">
        {file.uploadedByName ?? "—"}
      </td>
      <td className="px-3 py-2 text-right">
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={opening}
          aria-label={`${C.download} ${file.fileName}`}
          onClick={() => onDownload(file)}
        >
          <Download className="size-3" /> {opening ? C.downloading : C.download}
        </Button>
      </td>
    </tr>
  );
}

/** Bảng file đã đính kèm: tên, loại, dung lượng, thời điểm và người tải lên, nút Tải xuống mỗi dòng. */
export function AttachedFilesTable({
  kind,
  target,
  ownerId,
  files,
  opening,
  onDownload,
  onPreview,
}: {
  kind: ShippingFileKind;
  target: AttachedFilesTarget;
  ownerId: string;
  files: readonly AttachedFile[];
  opening: string | null;
  onDownload: (file: AttachedFile) => void;
  onPreview: (file: AttachedFile) => void;
}) {
  const C = SHIPPING_FILE_LABELS.common;
  return (
    <div className="border-border-default overflow-x-auto rounded-[var(--r-sm)] border">
      <table className="w-full text-[0.8125rem]">
        <caption className="sr-only">{SHIPPING_FILE_LABELS[kind].title}</caption>
        <thead className="text-ink-primary bg-bg-subtle text-left text-xs">
          <tr>
            <th scope="col" className={TH}>
              {C.columns.name}
            </th>
            <th scope="col" className={TH}>
              {C.columns.type}
            </th>
            <th scope="col" className={TH}>
              {C.columns.size}
            </th>
            <th scope="col" className={TH}>
              {C.columns.uploadedAt}
            </th>
            <th scope="col" className={TH}>
              {C.columns.uploadedBy}
            </th>
            <th scope="col" className="sr-only">
              {C.columns.actions}
            </th>
          </tr>
        </thead>
        <tbody>
          {files.map((file) => (
            <FileRow
              key={file.fileId}
              file={file}
              target={target}
              ownerId={ownerId}
              opening={opening === file.fileId}
              onDownload={onDownload}
              onPreview={onPreview}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
