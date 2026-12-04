"use client";

import { FULFILLMENT_PACKAGE_PERMISSIONS, STORAGE_KEYS, UI_LABELS } from "@/constants";
import { useColumnVisibility } from "@/hooks/use-column-visibility";

import { FulfillmentPermissionGate } from "./FulfillmentPermissionGate";
import { LOCKED_QUEUE_COLUMNS, QUEUE_COLUMNS } from "./carton-queue/constants";
import { QueueBody } from "./carton-queue/QueueBody";
import { QueueToolbar } from "./carton-queue/QueueToolbar";
import { useCartonCheckQueueState } from "./carton-queue/useCartonCheckQueueState";
import { useFulfillmentActor } from "./useFulfillmentActor";

const L = UI_LABELS.cartonCheck;

function CartonCheckQueueContent() {
  const actor = useFulfillmentActor();
  // READ = đọc dữ liệu (tách khỏi VIEW_PAGE mở trang — BE ADR-0004): thiếu thì không gọi API
  const canRead = actor.can(FULFILLMENT_PACKAGE_PERMISSIONS.read);
  const s = useCartonCheckQueueState(canRead);
  // Cột đang hiện — sở thích cá nhân, localStorage (state-persistence)
  const columns = useColumnVisibility(STORAGE_KEYS.adminPackingQueueColumns, QUEUE_COLUMNS, {
    locked: LOCKED_QUEUE_COLUMNS,
  });

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.queueTitle}</h1>
      {canRead && <QueueToolbar s={s} columns={columns} />}
      <QueueBody s={s} selfId={actor.userId} visible={columns.visible} />
    </div>
  );
}

/** Hàng chờ kiểm thùng (BE `GET /fulfillment/packing-queue`) — cần `fulfillment-packages:VIEW_PAGE`. */
export function CartonCheckQueue() {
  return (
    <FulfillmentPermissionGate
      scope="packing"
      permissions={[FULFILLMENT_PACKAGE_PERMISSIONS.viewPage]}
      variant="list"
    >
      <CartonCheckQueueContent />
    </FulfillmentPermissionGate>
  );
}
