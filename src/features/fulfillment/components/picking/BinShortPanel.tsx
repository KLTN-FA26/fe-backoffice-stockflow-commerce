"use client";

import { useState } from "react";

import { PICK_LINE_LABELS, PICK_LINE_LIMITS, SHORT_PICK_REASONS } from "@/constants";
import { ScanInput } from "@/components/backoffice/ScanInput";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

import { MONO } from "../primitives";
import { useBinShortReport } from "./useBinShortReport";
import { useLocationScan } from "./useLocationScan";

import type { PickLine } from "@/features/fulfillment/types";

const L = PICK_LINE_LABELS;
const B = L.binShort;

/**
 * Báo thiếu ngay trong hộp quét của bin (issue #420, docs 07 §4.4 bước 9): tick các thùng không lấy được (bin trống →
 * chọn tất cả), bấm lý do là gửi — mỗi thùng một `POST …/short` (BE chỉ có API theo dòng). Vị trí đã quét ở hộp quét
 * thì nhận sẵn; chưa thì quét tem bin một lần cho cả nhóm. Thùng BE từ chối hiện lỗi ngay ở dòng đó, thùng khác vẫn
 * được ghi nhận.
 */
export function BinShortPanel({
  taskId,
  location,
  lines,
  scannedLocation,
  onDone,
  onBack,
}: {
  taskId: string;
  location: string;
  /** Thùng còn chờ lấy của bin. */
  lines: readonly PickLine[];
  scannedLocation: string | null;
  /** Gửi xong không lỗi. */
  onDone: () => void;
  onBack: () => void;
}) {
  const [checked, setChecked] = useState<ReadonlySet<string>>(
    // Bin một thùng → tick sẵn
    () => new Set(lines.length === 1 ? lines.map((line) => line.lineId) : []),
  );
  const [confirmed, setConfirmed] = useState(scannedLocation === location ? location : "");
  const report = useBinShortReport(taskId);
  const scan = useLocationScan({
    expected: location,
    current: confirmed,
    accept: setConfirmed,
    reject: () => setConfirmed(""),
    serverMessage: report.locationError ?? undefined,
    serverSeq: report.errorSeq,
  });
  const toggle = (lineId: string) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(lineId)) next.delete(lineId);
      else next.add(lineId);
      return next;
    });
  const chosen = lines.filter((line) => checked.has(line.lineId));

  return (
    <section className="space-y-4 p-5">
      <div>
        <h2 className="text-ink-primary text-sm font-semibold">{B.title(location)}</h2>
        <p className="text-ink-secondary mt-1 text-[0.8125rem]">{B.hint}</p>
      </div>
      {!confirmed && (
        <ScanInput
          id="bin-short-location"
          label={L.shortScanLocation}
          placeholder={L.scanLocationPlaceholder}
          hint={L.shortScanHint(location)}
          maxLength={PICK_LINE_LIMITS.codeMax}
          feedback={scan.feedback}
          submitLabel={L.scanLocationConfirm}
          onScan={scan.onScan}
        />
      )}
      <fieldset className="space-y-1.5">
        <legend className="sr-only">{B.title(location)}</legend>
        {lines.map((line) => (
          <label
            key={line.lineId}
            className="border-border-default hover:bg-bg-muted flex cursor-pointer items-start gap-2.5 rounded-(--r-sm) border px-3 py-2"
          >
            <Checkbox
              checked={checked.has(line.lineId)}
              onCheckedChange={() => toggle(line.lineId)}
              className="mt-0.5"
            />
            <span className="min-w-0 flex-1">
              <span className={`text-ink-primary block text-[0.8125rem] font-medium ${MONO}`}>
                {line.lpn ?? "—"} <span className="text-ink-secondary text-xs">· {line.sku}</span>
              </span>
              {report.errors[line.lineId] && (
                <span role="alert" className="text-danger block text-xs">
                  {report.errors[line.lineId]}
                </span>
              )}
            </span>
          </label>
        ))}
        {lines.length > 1 && (
          <Button
            type="button"
            variant="link"
            size="xs"
            className="h-auto p-0"
            onClick={() => setChecked(new Set(lines.map((line) => line.lineId)))}
          >
            {B.selectAll}
          </Button>
        )}
      </fieldset>
      {/* Lý do = nút gửi: chỉ hai giá trị, bấm một lần (đeo găng) */}
      <div className="grid grid-cols-2 gap-2">
        {SHORT_PICK_REASONS.map((reason) => (
          <Button
            key={reason}
            type="button"
            variant={reason === "NOT_FOUND" ? "default" : "outline"}
            disabled={!confirmed || chosen.length === 0 || report.pending}
            onClick={() =>
              void report.submit(chosen, confirmed, reason).then((result) => {
                setChecked((prev) => new Set([...prev].filter((id) => !result.done.includes(id))));
                if (result.locationRejected) setConfirmed("");
                if (result.allOk) onDone();
              })
            }
            className="h-12 rounded-(--action-radius) text-[0.8125rem] whitespace-normal"
          >
            {L.shortReasons[reason]}
          </Button>
        ))}
      </div>
      <Button type="button" variant="outline" className="w-full" onClick={onBack}>
        {B.back}
      </Button>
    </section>
  );
}
