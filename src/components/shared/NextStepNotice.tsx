import { Notice } from "@/components/shared/Notice";

import type { ReactNode } from "react";

export interface NextStepRow {
  key: string;
  /** Ai làm việc này; vắng ở dòng không phải việc của ai (vd không tải được). */
  actor?: string;
  /** Việc cần làm: chữ thường, hoặc liên kết xuống khối cần làm. */
  text: ReactNode;
  /** Nút của bước; vắng khi người xem không làm được bước này. */
  action?: ReactNode;
}

/**
 * Dải "Việc tiếp theo" DUY NHẤT dưới đầu trang một đối tượng (đơn hàng, chuyến xe…): mỗi việc đang chờ một dòng "<ai>:
 * <việc>" + đúng một nút cho người làm được; người khác chỉ thấy đang chờ ai (không truyền `action`). Chỉ bố cục — trang
 * quyết định ai / việc / nút (`orderNextStep`, `loadNextStep`); component không biết nghiệp vụ. Không có việc → không vẽ.
 */
export function NextStepNotice({
  title,
  steps,
}: {
  /** Tên truy cập của dải và chữ ẩn đọc trước câu (vd "Việc tiếp theo"). */
  title: string;
  steps: readonly NextStepRow[];
}) {
  if (steps.length === 0) return null;
  return (
    <Notice tone="info" className="mb-5 [&>div]:flex-1">
      <section aria-label={title} className="space-y-2">
        {steps.map(({ key, actor, text, action }) => (
          <div
            key={key}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 not-first:border-t not-first:border-(--table-line) not-first:pt-2"
          >
            <p>
              <span className="sr-only">{title}: </span>
              {actor && <span className="font-semibold">{actor}: </span>}
              {text}
            </p>
            {/* A small button is taller than the sentence: it may not push the sentence off the icon's line */}
            {action && <div className="-my-1 shrink-0">{action}</div>}
          </div>
        ))}
      </section>
    </Notice>
  );
}
