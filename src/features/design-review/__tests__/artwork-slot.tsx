/** Chỗ của bản xem 2D / 3D: màn thật lấy từ `components/backoffice/design-artwork`; test của module chỉ cần ảnh khách gửi. */
import { SignedFilePreview } from "@/components/backoffice/SignedFilePreview";

import { PREVIEW_CONTENT_TYPE } from "../components/copy";

import type { DesignArtworkOf } from "../components/DesignReviewDetail";
import type { RoundArtworkOf } from "../components/ReviewRoundDetail";

export const pictureOnly: DesignArtworkOf = (design, refresh) =>
  design.previewUrl ? (
    <SignedFilePreview
      url={design.previewUrl}
      contentType={PREVIEW_CONTENT_TYPE}
      alt={`Ảnh xem trước ${design.name}`}
      onRefresh={refresh}
    />
  ) : null;

export const noDialog: RoundArtworkOf = () => null;
