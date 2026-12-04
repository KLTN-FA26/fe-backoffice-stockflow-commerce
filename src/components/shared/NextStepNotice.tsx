import { Notice } from "@/components/shared/Notice";

import type { ReactNode } from "react";

/**
 * Dải "Việc tiếp theo" DUY NHẤT dưới đầu trang một đối tượng (đơn hàng, chuyến xe…): "<ai>: <việc>" + đúng một nút cho người
 * làm được; người khác chỉ thấy đang chờ ai (không truyền `action`). Chỉ bố cục — trang quyết định ai / việc / nút
 * (`orderNextStep`, `loadNextStep`); component không biết nghiệp vụ.
 */
export function NextStepNotice({
  title,
  actor,
  text,
  action,
}: {
  /** Tên truy cập của dải và chữ ẩn đọc trước câu (vd "Việc tiếp theo"). */
  title: string;
  actor: string;
  /** Việc cần làm — chữ thường, hoặc một liên kết (neo xuống khối cần làm). */
  text: ReactNode;
  /** Nút của bước; vắng khi người xem không làm được bước này. */
  action?: ReactNode;
}) {
  return (
    <Notice tone="info" className="mb-5 [&>div]:flex-1">
      <section
        aria-label={title}
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
      >
        <p>
          <span className="sr-only">{title}: </span>
          <span className="font-semibold">{actor}:</span> {text}
        </p>
        {action && <div className="shrink-0">{action}</div>}
      </section>
    </Notice>
  );
}
