import { UI_LABELS } from "@/constants";

import { TripCodes } from "../load/TripCodes";
import { InfoItem } from "../primitives";

import type { Manifest } from "@/features/shipping/types";

const F = UI_LABELS.shipping.ftl;

/**
 * Biên bản của riêng một xe trong kế hoạch (docs 09 BR-15): mã kế hoạch, số xe, loại xe và mã chuyến (BR-24 — mã duy nhất của
 * chuyến, thay mã vận đơn), kèm mã QR và mã vạch Code 128 như bản PDF.
 */
export function ManifestVehicleInfo({ manifest }: { manifest: Manifest }) {
  return (
    <>
      <InfoItem
        label={F.manifest.vehicle}
        value={F.manifest.vehicleValue(manifest.loadPlanCode, manifest.vehicleSeq)}
        mono
      />
      <InfoItem label={F.manifest.vehicleType} value={manifest.vehicleTypeCode ?? "—"} mono />
      <InfoItem
        label={F.manifest.tripCode}
        value={
          <>
            <span>{manifest.loadCode}</span>
            <TripCodes value={manifest.loadCode} />
          </>
        }
        mono
      />
    </>
  );
}

/** Dòng ghi chú dưới tiêu đề biên bản: biên bản theo xe. */
export function ManifestVehicleNote() {
  return <p className="text-ink-secondary text-center text-xs">{F.manifest.perVehicleNote}</p>;
}
