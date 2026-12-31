import { saveFile } from "@/lib/api/file-download";
import { safeHttpUrl } from "@/lib/api/signed-url";

import { designReviewErrorMessage } from "@/features/design-review/errors";

import { toast } from "@/components/shared/Toast";

import { DESIGN_DETAIL_LABELS as L } from "../copy";

type LinkOf = () => Promise<{ url: string }>;

/** Link ký ngắn hạn nên luôn lấy mới lúc bấm; lỗi báo bằng toast. */
async function withLink(linkOf: LinkOf, act: (url: string) => void | Promise<void>) {
  try {
    const url = safeHttpUrl((await linkOf()).url);
    if (url) await act(url);
    else toast.error(L.badLink);
  } catch (error) {
    toast.error(designReviewErrorMessage(error));
  }
}

/** Mở link ở tab mới: link `inline` thì trình duyệt hiện file, link `attachment` thì tải về. */
export const openInTab = (linkOf: LinkOf) =>
  void withLink(linkOf, (url) => {
    window.open(url, "_blank", "noopener,noreferrer");
  });

/** Lưu file có link `inline` (ảnh gốc): mở link chỉ hiện ảnh, nên tải nội dung rồi lưu với tên gốc. */
export const saveFromLink = (linkOf: LinkOf, fileName: string) =>
  void withLink(linkOf, async (url) => {
    const answer = await fetch(url, { credentials: "omit" }).catch(() => null);
    if (answer?.ok) saveFile({ blob: await answer.blob(), fileName });
    else toast.error(L.downloadFailed);
  });
