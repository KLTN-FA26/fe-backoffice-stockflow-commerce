import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { PLATE_SET_ROUTES } from "@/features/plate-set/pending-shared";
import { RouteNotFound } from "@/components/backoffice/RouteStates";

export default function NotFound() {
  return (
    <RouteNotFound
      title={PLATE_SET_LABELS.notFoundTitle}
      description={PLATE_SET_LABELS.notFoundDescription}
      href={PLATE_SET_ROUTES.list}
    />
  );
}
