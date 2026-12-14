import { QRCodeSVG } from "qrcode.react";

import { UI_LABELS } from "@/constants";
import { Code128 } from "@/components/shared/Code128";

const F = UI_LABELS.shipping.ftl.manifest;

/**
 * Như BE `ManifestDocument`: chỉ mã chuyến dạng hệ thống (BR-24: `SFC-<kho>-<YYMMDD>-<NNN>-<Luhn>` — chữ hoa, số, "-") mới in mã
 * vạch / QR; mã chuyến cũ `LD-…` cũng đúng dạng nên cũng có mã. Mã khác dạng chỉ hiện chữ.
 */
export const isScannableTripCode = (value: string): boolean => /^[A-Z0-9-]+$/.test(value);

/**
 * Mã chuyến dạng mã quét (BR-24: in mã vạch trên biên bản bàn giao): QR + mã vạch Code 128 — cùng kiểu mã vạch BE dùng trên PDF.
 * Khung nền trắng, chiều cao cố định nên không xê dịch bố cục; mã vạch giãn theo bề rộng khung (tối đa 20rem).
 */
export function TripCodes({ value }: { value: string }) {
  if (!isScannableTripCode(value)) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-3" data-testid="trip-codes">
      <QRCodeSVG value={value} size={56} role="img" aria-label={`${F.tripQr} ${value}`} />
      <div className="h-10 w-full max-w-80 min-w-40 flex-1 rounded-[var(--r-sm)] bg-white px-1 py-1 text-black">
        <Code128
          value={value}
          height={32}
          quiet={4}
          label={`${F.tripBarcode} ${value}`}
          className="w-full"
        />
      </div>
    </div>
  );
}
