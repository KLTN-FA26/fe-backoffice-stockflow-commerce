"use client";

import { SignedFilePreview } from "@/components/backoffice/SignedFilePreview";
import { DESIGN_ARTWORK_LABELS as LABELS } from "@/constants/labels-design-artwork";
import {
  currentSubmission,
  PREVIEW_CONTENT_TYPE,
  useDesignArtifacts,
} from "@/features/design-review";
import { DesignArtwork } from "@/features/product-design";

import type { Design } from "@/features/design-review";

/** Bản còn đang quyết định: file vẽ trên khuôn in hiện tại. Bản đã quyết định cần khuôn lưu kèm lúc duyệt. */
const UNDER_REVIEW: readonly Design["status"][] = ["SALES_REVIEW", "PENDING_REVIEW"];

/**
 * Bản 3D / 2D / ảnh của một thiết kế khách gửi (docs 12 §4.4 bước 13): danh sách file thuộc module duyệt, phần dựng hình
 * thuộc module cấu hình in, nên ghép ở đây.
 */
export function CustomerDesignArtwork({
  design,
  refresh,
  fill,
  onEnlarge,
}: {
  design: Design;
  /** Lấy lại link ảnh khách gửi khi hết hạn. */
  refresh: () => void;
  fill?: boolean;
  onEnlarge?: () => void;
}) {
  const artifacts = useDesignArtifacts(design.id);
  const { current } = currentSubmission(artifacts.data ?? []);
  const printFile = current.find(({ role }) => role === "PRINT_READY");
  return (
    <DesignArtwork
      designId={design.id}
      file={
        artifacts.data
          ? printFile
            ? { artifactId: printFile.artifactId, outdated: printFile.outdated === true }
            : null
          : undefined
      }
      retryFile={artifacts.isError ? () => void artifacts.refetch() : undefined}
      artworkForm={design.print?.artworkForm}
      printLayout={design.print?.layout}
      underReview={UNDER_REVIEW.includes(design.status)}
      fill={fill}
      onEnlarge={onEnlarge}
      picture={(size) =>
        design.previewUrl ? (
          <SignedFilePreview
            url={design.previewUrl}
            contentType={PREVIEW_CONTENT_TYPE}
            alt={LABELS.pictureAlt(design.name)}
            size={size}
            onRefresh={refresh}
          />
        ) : (
          <p className="text-ink-tertiary text-[0.8125rem]">{LABELS.noPicture}</p>
        )
      }
    />
  );
}
