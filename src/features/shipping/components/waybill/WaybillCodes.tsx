import { QRCodeSVG } from "qrcode.react";

import { UI_LABELS } from "@/constants";
import { Code128 } from "@/components/shared/Code128";

const F = UI_LABELS.shipping.ftl.manifest;

/** Như BE `ManifestDocument`: chỉ mã đúng dạng hệ thống (chữ hoa, số, "-") mới in mã vạch / QR; mã cũ chỉ hiện chữ. */
export const isScannableWaybill = (value: string): boolean => /^[A-Z0-9-]+$/.test(value);

/**
 * Mã vận đơn dạng mã quét (NC-2b): QR + mã vạch Code 128 — cùng kiểu mã vạch BE dùng trên PDF biên bản. Khung nền trắng,
 * chiều cao cố định nên không xê dịch bố cục; mã vạch giãn theo bề rộng khung (tối đa 20rem), đọc được trên màn hẹp.
 */
export function WaybillCodes({ value }: { value: string }) {
  if (!isScannableWaybill(value)) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-3" data-testid="waybill-codes">
      <QRCodeSVG value={value} size={56} role="img" aria-label={`${F.waybillCode} ${value}`} />
      <div className="h-10 w-full max-w-80 min-w-40 flex-1 rounded-[var(--r-sm)] bg-white px-1 py-1 text-black">
        <Code128
          value={value}
          height={32}
          quiet={4}
          label={`${F.waybillBarcode} ${value}`}
          className="w-full"
        />
      </div>
    </div>
  );
}
