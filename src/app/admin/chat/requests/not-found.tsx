import { ADMIN_ROUTES } from "@/constants";
import { CHAT_INTERNAL_REQUEST_LABELS } from "@/constants/labels-chat-actions";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={CHAT_INTERNAL_REQUEST_LABELS.notFound}
      description={CHAT_INTERNAL_REQUEST_LABELS.emptyDescription}
      href={ADMIN_ROUTES.chat.requests.list}
    />
  );
}
