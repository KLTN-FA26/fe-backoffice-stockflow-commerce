import { redirect } from "next/navigation";

import { ADMIN_ROUTES } from "@/constants";

/** Hàng đợi gửi lẻ đã bỏ (docs 12 BR-19): link cũ (thông báo, bookmark) về danh sách vòng duyệt. */
export default function DesignReviewQueuePage() {
  redirect(ADMIN_ROUTES.designReviewRounds.list);
}
