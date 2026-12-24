import { UI_LABELS } from "@/constants";
import { isAutoCancelled, needsCarrierBookingCancel } from "@/features/shipping/ftl-selectors";
import { Alert } from "@/components/shared/Alert";

import type { Load } from "@/features/shipping/types";
import { formatPhone } from "@/lib/format";

const N = UI_LABELS.shipping.ftl.bookingToCancel;
const F = UI_LABELS.shipping.field;

/**
 * Chuyến nguyên xe đã huỷ sau khi đã đặt xe (kế hoạch mở lại / huỷ, hoặc hệ thống tự huỷ vì xe không còn gì
 * để chở): đặt xe ở ngoài hệ thống vẫn còn → nhắc điều phối huỷ với bên vận chuyển (BE `carrierBookingToCancel`).
 */
export function BookingToCancelNotice({ load }: { load: Load }) {
  if (!needsCarrierBookingCancel(load)) return null;
  const details = [
    load.vehiclePlate && `${F.vehiclePlate}: ${load.vehiclePlate}`,
    load.driverName && `${F.driverName}: ${load.driverName}`,
    load.driverPhone && `${F.driverPhone}: ${formatPhone(load.driverPhone)}`,
  ].filter(Boolean);
  return (
    <Alert tone="warning" title={N.title}>
      <p>{N.body}</p>
      {details.length > 0 && <p className="mt-1">{details.join(" · ")}</p>}
      {/* Lý do tự huỷ do BE viết bằng tiếng Anh → chỉ hiện câu tiếng Việt; lý do do người nhập thì hiện nguyên văn */}
      {isAutoCancelled(load) ? (
        <p className="mt-1">{N.autoCancelled}</p>
      ) : (
        load.cancelReason && (
          <p className="mt-1">
            {N.reason} {load.cancelReason}
          </p>
        )
      )}
    </Alert>
  );
}
