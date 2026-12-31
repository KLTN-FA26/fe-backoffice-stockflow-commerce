import { DESIGN_REVIEW_LABELS } from "@/constants";

import { DetailPanel } from "@/components/shared/DetailPanel";

import { DESIGN_DETAIL_LABELS as L } from "../copy";

import type { ReactNode } from "react";

/**
 * Bản xem trước của thiết kế: 3D / 2D dựng từ file khách gửi, hoặc ảnh khách gửi (docs 12 §4.4 bước 13). Phần dựng hình
 * thuộc module cấu hình in nên lớp ghép (`components/backoffice/design-artwork`) đưa vào. Câu "màu in thật có thể khác"
 * luôn hiện (module 12).
 */
export function DesignPreview({ children }: { children: ReactNode }) {
  return (
    <DetailPanel title={L.preview} description={DESIGN_REVIEW_LABELS.colorDisclaimer}>
      {children}
    </DetailPanel>
  );
}
