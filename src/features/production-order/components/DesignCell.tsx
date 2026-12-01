"use client";

import { Image as ImageIcon } from "lucide-react";

import { PRODUCTION_LABELS } from "@/constants";

import { DesignSnapshotPreview } from "@/components/backoffice/DesignSnapshotPreview";
import { SignedFilePreview } from "@/components/backoffice/SignedFilePreview";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const L = PRODUCTION_LABELS.detail;
/** Ảnh xem trước BE ký sẵn trên dòng đơn bán là PNG (cùng quy ước với màn duyệt thiết kế). */
const PREVIEW_CONTENT_TYPE = "image/png";

/**
 * Nút xem ảnh thiết kế khách đã xác nhận (snapshot) — ảnh chỉ tải khi bấm mở (link ký ngắn hạn, không gọi trước cho
 * mọi dòng). Không có snapshot / không xem được (thiếu `customerId`) → "Chưa gắn thiết kế".
 */
export function DesignCell({
  sku,
  designSnapshotId,
  customerId,
}: {
  sku: string;
  designSnapshotId?: string | null;
  customerId: string | null;
}) {
  if (!designSnapshotId || !customerId)
    return <span className="text-ink-tertiary text-xs">{L.designNone}</span>;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={L.viewDesign(sku)}>
          <ImageIcon className="text-dot-info size-3.5" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <DesignSnapshotPreview snapshotId={designSnapshotId} customerId={customerId} name={sku} />
      </PopoverContent>
    </Popover>
  );
}

/**
 * Ô "Ảnh" của một dòng: ảnh nhỏ hiện thẳng trong bảng từ `previewUrl` BE ký sẵn. Không có link mà có snapshot khách đã
 * xác nhận → nút mở ảnh (tải khi bấm); không có gì → "—".
 */
export function DesignThumb({
  sku,
  designSnapshotId,
  designName,
  previewUrl,
  customerId,
  onRefreshPreview,
}: {
  sku: string;
  designSnapshotId?: string | null;
  designName?: string | null;
  previewUrl?: string | null;
  customerId: string | null;
  onRefreshPreview?: () => void;
}) {
  if (previewUrl)
    return (
      <SignedFilePreview
        url={previewUrl}
        contentType={PREVIEW_CONTENT_TYPE}
        alt={`Thiết kế: ${designName ?? sku}`}
        size="row"
        onRefresh={() => onRefreshPreview?.()}
      />
    );
  if (designSnapshotId && customerId)
    return <DesignCell sku={sku} designSnapshotId={designSnapshotId} customerId={customerId} />;
  return <span className="text-ink-tertiary">—</span>;
}
