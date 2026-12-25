import {
  DESIGN_PRINT_INFO_LABELS as P,
  DESIGN_REVIEW_FLAG_LABELS,
  DESIGN_SURFACE_LABELS,
  OVER_LIMIT_POLICY_LABELS,
  PRINT_LAYOUT_LABELS,
} from "@/constants";

import { cn } from "cn";

import {
  colourEstimate,
  colourReadingOf,
  printsNothing,
} from "@/features/design-review/colour-readings";
import { overColourLimit } from "@/features/design-review/sales-selectors";

import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";

import { ColourReadingLine } from "./ColourReadingLine";

import type { Design } from "@/features/design-review/types";

const layoutText = (layout: string) => PRINT_LAYOUT_LABELS[layout] ?? layout;
const text = (value: unknown) => (typeof value === "string" ? value : null);

/**
 * Khối "Thông tin in" của bản thiết kế (FE-02 §A9, FE-01 §3.2 bước 9): cách in + kiểu vùng in khách chọn, số màu máy đếm
 * lúc gửi so với giới hạn của lựa chọn in, chính sách vượt màu, các cờ "Cần soát" (câu tiếng Việt theo `rule`, không hiện
 * `message` tiếng Anh của BE) kèm số đo màu ảnh của cờ, và số màu máy đo ước tính khi lớn hơn số đếm theo lời khai. Bản đã duyệt: thông tin đã xác nhận lấy từ `print.confirmed`, không từ `countedColours`.
 */
export function DesignPrintPanel({ design }: { design: Design }) {
  const print = design.print;
  if (!print)
    return (
      <DetailPanel title={P.title}>
        <p className="text-ink-tertiary text-[0.8125rem]">{P.noPrint}</p>
      </DetailPanel>
    );
  const confirmed = print.confirmed;
  const estimate = colourEstimate(print);
  return (
    <DetailPanel title={P.title} description={P.description}>
      <FactGrid columns={3}>
        <Fact label={P.method}>
          {print.methodName} · {layoutText(print.layout)}
        </Fact>
        <Fact label={P.colours}>
          <span className={cn("tabular-nums", overColourLimit(print) && "text-danger")}>
            {P.coloursValue(print.countedColours ?? null, print.maxColours ?? null)}
          </span>
        </Fact>
        {estimate !== null && (
          <Fact label={P.measuredFact}>
            <span
              className={cn(
                "tabular-nums",
                print.maxColours != null && estimate > print.maxColours && "text-danger",
              )}
            >
              {P.measuredValue(estimate)}
            </span>
          </Fact>
        )}
        {print.artworkForm && (
          <Fact label={P.artworkForm} wide>
            {P.artworkFormValue[print.artworkForm] ?? print.artworkForm}
          </Fact>
        )}
        <Fact label={P.policy}>
          {print.overLimitPolicy
            ? (OVER_LIMIT_POLICY_LABELS[print.overLimitPolicy] ?? print.overLimitPolicy)
            : "—"}
        </Fact>
        {confirmed && (
          <Fact label={P.confirmed} wide>
            {P.confirmedText(
              confirmed.methodName,
              layoutText(confirmed.layout),
              confirmed.colourCount,
              confirmed.plateCount,
            )}
          </Fact>
        )}
        {confirmed?.overLimitReason && (
          <Fact label={P.overLimitReason} wide>
            {confirmed.overLimitReason}
          </Fact>
        )}
        <Fact label={P.flags} wide>
          {print.reviewFlags.length === 0 ? (
            <span className="text-ink-secondary">{P.flagsNone}</span>
          ) : (
            <ul className="space-y-1">
              {print.reviewFlags.map((flag, index) => {
                const rule = text(flag.rule) ?? "";
                const surface = text(flag.surfaceCode);
                const reading = colourReadingOf(flag);
                return (
                  <li key={`${rule}-${index}`} className="text-ink-primary">
                    {printsNothing(flag) ? (
                      <span className="text-danger">{P.flagAllWhite}</span>
                    ) : (
                      (DESIGN_REVIEW_FLAG_LABELS[rule] ?? rule)
                    )}
                    {surface && (
                      <span className="text-ink-secondary">
                        {" · "}
                        {DESIGN_SURFACE_LABELS[surface] ?? surface}
                      </span>
                    )}
                    {reading && <ColourReadingLine reading={reading} />}
                  </li>
                );
              })}
            </ul>
          )}
        </Fact>
      </FactGrid>
    </DetailPanel>
  );
}
