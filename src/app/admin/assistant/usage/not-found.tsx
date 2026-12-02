import { ADMIN_ROUTES, UI_LABELS } from "@/constants";
import { MARKED_ANSWERS_LABELS } from "@/constants/labels-assistant-admin";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

/** Cờ trợ lý tắt hoặc đường dẫn sai → về trang chủ back-office. */
export default function NotFound() {
  return (
    <RouteNotFound
      title={MARKED_ANSWERS_LABELS.notFoundTitle}
      description={MARKED_ANSWERS_LABELS.notFoundDescription}
      href={ADMIN_ROUTES.home}
      actionLabel={UI_LABELS.common.backToHome}
    />
  );
}
