"use client";

import { getAssetUrl, getSourceFileUrl } from "@/features/design-review/api-originals";

import { DESIGN_DETAIL_LABELS as L } from "../copy";
import { DesignFileRow } from "./DesignFileRow";
import { openInTab, saveFromLink } from "./file-links";

import type { OriginalFile } from "@/features/design-review/types";

/**
 * Ảnh gốc và file nguồn khách tải lên bản thiết kế. File nguồn (AI, EPS, CDR…) chỉ tải về: BE không ký link xem cho nó và
 * trình duyệt cũng không mở được phần lớn các định dạng này.
 */
export function OriginalFiles({
  designId,
  files,
}: {
  designId: string;
  files: readonly OriginalFile[];
}) {
  return (
    <ul className="divide-y divide-(--table-line)">
      {files.map((file) => {
        if (file.kind === "source")
          return (
            <DesignFileRow
              key={file.id}
              {...file}
              kind={L.sourceFile(file.format)}
              onDownload={() => openInTab(() => getSourceFileUrl(designId, file.id))}
            />
          );
        const link = () => getAssetUrl(designId, file.id);
        return (
          <DesignFileRow
            key={file.id}
            {...file}
            kind={L.originalImage}
            onView={() => openInTab(link)}
            onDownload={() => saveFromLink(link, file.name)}
          />
        );
      })}
    </ul>
  );
}
