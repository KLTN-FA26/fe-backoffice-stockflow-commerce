import { DELIVERY_BATCH_STATE_LABELS, DELIVERY_SCHEDULE_LABELS } from "@/constants";
import { ORDER_DOCUMENT_LABELS } from "@/constants/labels-order-document";

import { formatPhone } from "@/lib/format";

import { DocumentColumn, DocumentRow } from "@/components/shared/DocumentSheet";
import { EmailText } from "@/components/shared/EmailText";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";

import { formatWindowRange } from "../../delivery-window-rules";
import { nextDeliveryBatch, shippingWarehouseOf } from "../../flow-selectors";
import { isPastContract } from "../../selectors";
import { canChangeShippingAddress } from "../../shipping-address";
import { OrderShippingAddressAction } from "../OrderShippingAddressAction";
import { loadedValue } from "./loaded-value";

import type { UseQueryResult } from "@tanstack/react-query";
import type { PermissionCode } from "@/lib/auth";
import type { DeliverySchedule } from "../../delivery-batch-api";
import type { Order } from "../../types";

const D = ORDER_DOCUMENT_LABELS.delivery;

/** The second line of a value: what qualifies the line above it. */
const NOTE = "text-ink-secondary block text-xs leading-5 font-normal";

/** The warehouse chosen for the order, by the name and code the order carries; its id is never shown (BO-UX-6). */
function WarehouseRow({ order }: { order: Order }) {
  const { id, name, code } = shippingWarehouseOf(order);
  // Nobody chooses a warehouse before the contract is signed: until then its absence is not news.
  if (!id && !isPastContract(order.status)) return null;
  return (
    <DocumentRow label={D.warehouse}>
      {id ? (name ?? code ?? D.warehouseChosen) : D.warehouseNone}
      {name && code && <span className={`${NOTE} ${FACT_CODE_CLASS}`}>{code}</span>}
    </DocumentRow>
  );
}

/** When goods leave next: the first delivery batch not delivered yet (docs 17 §5.5); no row once all of them are. */
function nextDelivery({ batches }: DeliverySchedule) {
  const batch = nextDeliveryBatch(batches);
  if (!batch) return null;
  return (
    <>
      {formatWindowRange(batch.windowStart, batch.windowEnd)}
      <span className={NOTE}>
        {batches.length > 1 && `${D.batchOf(batch.seq, batches.length)} · `}
        {DELIVERY_BATCH_STATE_LABELS[batch.state]}
        {batch.late && (
          <span className="text-danger font-medium"> · {DELIVERY_SCHEDULE_LABELS.late}</span>
        )}
      </span>
    </>
  );
}

/** Where the goods go: who takes them, the address, the warehouse they leave from and when they leave next. */
export function OrderDeliveryColumn({
  order,
  can,
  schedule,
}: {
  order: Order;
  can: (code: PermissionCode) => boolean;
  schedule: UseQueryResult<DeliverySchedule, unknown>;
}) {
  const { recipientName, recipientPhone, contactEmail, shippingAddressText } = order;
  // Hidden from the first carton loaded (08 BR-04). UI-only — Backend phải re-check (BR-16, ORDER_ADDRESS_LOCKED)
  const changesAddress = canChangeShippingAddress(order, can);
  const next = loadedValue(schedule, nextDelivery);
  return (
    <DocumentColumn label={D.title}>
      {(recipientName || recipientPhone || contactEmail) && (
        <DocumentRow label={D.recipient}>
          {recipientName}
          {recipientPhone && (
            <span className="whitespace-nowrap">
              {recipientName && " · "}
              {formatPhone(recipientPhone)}
            </span>
          )}
          {contactEmail && <EmailText email={contactEmail} className={NOTE} />}
        </DocumentRow>
      )}
      {(shippingAddressText || changesAddress) && (
        <DocumentRow label={D.address}>
          {shippingAddressText}
          {changesAddress && (
            <span className="block font-normal">
              <OrderShippingAddressAction order={order} />
            </span>
          )}
        </DocumentRow>
      )}
      <WarehouseRow order={order} />
      {next && <DocumentRow label={D.next}>{next}</DocumentRow>}
    </DocumentColumn>
  );
}
