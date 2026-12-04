import { ADMIN_ROUTES } from "@/constants";
import { LOT_TRACE_LABELS } from "@/features/lot-trace";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

/** `notFound()` dưới chi tiết lô (id không hợp lệ / không tồn tại): về danh sách lô, như ở trang danh sách. */
export default function NotFound() {
  return (
    <RouteNotFound
      title={LOT_TRACE_LABELS.notFoundTitle}
      description={LOT_TRACE_LABELS.notFoundDescription}
      href={ADMIN_ROUTES.lots.list}
      actionLabel={LOT_TRACE_LABELS.backToList}
    />
  );
}
