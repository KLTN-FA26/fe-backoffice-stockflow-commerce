"use client";

import {
  PROGRESS_STEP_LABELS,
  QUOTE_REQUEST_PROGRESS_LABELS as L,
} from "@/constants/labels-progress";
import { QUOTE_REQUEST_PROGRESS_STEPS } from "@/constants/quote-costing";

import { ApiError } from "@/lib/api/error";

import {
  ProgressLoadError,
  ProgressSteps,
  ProgressStepsSkeleton,
} from "@/components/shared/ProgressSteps";

import { quoteRequestStepView } from "../../progress-selectors";
import { useQuoteRequestProgress } from "../../progress-queries";

/** 409 `CUSTOMER_OWNED_BY_OTHER_SALES`: câu của BE; 403: không quyền (không thử lại); còn lại: lỗi tải + thử lại. */
function errorOf(error: unknown): { message: string; retry: boolean } {
  if (error instanceof ApiError && error.status === 409)
    return { message: error.message, retry: false };
  if (error instanceof ApiError && error.status === 403)
    return { message: PROGRESS_STEP_LABELS.forbidden, retry: false };
  return { message: PROGRESS_STEP_LABELS.loadFailed, retry: true };
}

/**
 * Bảy bước của yêu cầu báo giá ở đầu khung hồ sơ (BE `GET /design-project-quote-requests/{id}/progress`, kế hoạch báo giá
 * 8.1): người giữ, từ lúc nào, quá hạn, "2/3" thiết kế. Chỉ đọc. Chỗ ghép chỉ gắn khi người dùng có `sales-quotes:READ` —
 * Backend phải re-check.
 */
export function QuoteRequestProgressSteps({ requestId }: { requestId: string }) {
  const query = useQuoteRequestProgress(requestId);
  let body;
  if (query.isPending) body = <ProgressStepsSkeleton count={QUOTE_REQUEST_PROGRESS_STEPS.length} />;
  else if (query.isError) {
    const { message, retry } = errorOf(query.error);
    body = (
      <ProgressLoadError
        message={message}
        onRetry={retry ? () => void query.refetch() : undefined}
      />
    );
  } else if (query.data.steps.length === 0)
    body = <p className="text-ink-tertiary text-[0.8125rem]">{PROGRESS_STEP_LABELS.empty}</p>;
  else
    body = (
      <ProgressSteps
        label={L.ariaSteps}
        steps={query.data.steps.map((step) => {
          const view = quoteRequestStepView(step);
          return {
            key: view.key,
            label: view.label,
            state: view.state,
            alert: view.alert,
            detail: view.lines.length
              ? view.lines.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))
              : undefined,
          };
        })}
      />
    );
  return <div className="min-w-0 flex-1">{body}</div>;
}
