import { DESIGN_PRINT_INFO_LABELS as P, MEASURED_TONE_LABELS } from "@/constants";

import type { ColourReading } from "@/features/design-review/colour-readings";

/**
 * Số đo màu ảnh dưới một cờ "Cần soát": kiểu ảnh + số mực đo được (lượt gửi cũ: so với khách khai), các màu đo được (ô màu + mã), và
 * lời nhắc khi ảnh chuyển màu. Người duyệt thấy máy đo ra gì thay vì tự đoán lại từ ảnh.
 */
export function ColourReadingLine({ reading }: { reading: ColourReading }) {
  const tone = reading.tone ? (MEASURED_TONE_LABELS[reading.tone] ?? reading.tone) : null;
  return (
    <div className="text-ink-secondary mt-0.5 space-y-1 text-[0.8125rem]">
      <p className="tabular-nums">{P.measured(tone, reading.measuredInks, reading.declaredInks)}</p>
      {reading.colours.length > 0 && (
        <ul aria-label={P.measuredColours} className="flex flex-wrap gap-x-3 gap-y-1">
          {reading.colours.map((hex) => (
            <li key={hex} className="flex items-center gap-1.5 font-mono text-xs">
              <span
                aria-hidden
                className="border-border-strong size-3.5 rounded-full border"
                // Màu do máy đo ảnh trả về (dữ liệu), không phải màu giao diện.
                style={{ backgroundColor: hex }}
              />
              {hex.toUpperCase()}
            </li>
          ))}
        </ul>
      )}
      {reading.tone === "CONTINUOUS" && <p className="text-ink-primary">{P.continuousHint}</p>}
    </div>
  );
}
