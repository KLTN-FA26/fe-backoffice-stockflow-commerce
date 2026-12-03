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

/** Báo thiếu ở một bin, hoặc ở cả một kệ (thùng của lượt trên mọi bin của kệ). */
export type ShortScope = { kind: "bin"; location: string } | { kind: "shelf"; shelf: string };

/**
 * Báo thiếu ngay trong hộp quét (issue #420, docs 07 §4.4 bước 9): tick các thùng không lấy được (chọn tất cả khi trống),
 * bấm lý do là gửi — mỗi thùng một `POST …/short` với mã bin của chính thùng đó (BE chỉ có API theo dòng, kiểm vị trí
 * theo dòng). Theo bin: quét tem bin đó (đã quét ở hộp quét thì nhận sẵn). Theo kệ: quét tem một bin bất kỳ của kệ là
 * đủ cho cả nhóm. Thùng BE từ chối hiện lỗi ngay ở dòng đó, thùng khác vẫn được ghi nhận.
 */
export function BinShortPanel({
  taskId,
  scope,
  lines,
  scannedLocation,
  onDone,
  onBack,
}: {
  taskId: string;
  scope: ShortScope;
  /** Thùng còn chờ lấy trong phạm vi (bin / kệ). */
  lines: readonly PickLine[];
  scannedLocation: string | null;
  /** Gửi xong không lỗi. */
  onDone: () => void;
  onBack: () => void;
}) {
  const shelf = scope.kind === "shelf";
  const locations = shelf ? [...new Set(lines.map((line) => line.locationCode))] : [scope.location];
  const [checked, setChecked] = useState<ReadonlySet<string>>(
    // Một thùng → tick sẵn
    () => new Set(lines.length === 1 ? lines.map((line) => line.lineId) : []),
  );
  const [confirmed, setConfirmed] = useState(
    scannedLocation && locations.includes(scannedLocation) ? scannedLocation : "",
  );
  const report = useBinShortReport(taskId);
  const scan = useLocationScan({
    expected: locations,
    current: confirmed,
    accept: setConfirmed,
    reject: () => setConfirmed(""),
    serverMessage: report.locationError ?? undefined,
    serverSeq: report.errorSeq,
    mismatchMessage: shelf ? B.shelfScanWrong(scope.shelf) : undefined,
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
        <h2 className="text-ink-primary text-sm font-semibold">
          {shelf ? B.shelfTitle(scope.shelf) : B.title(scope.location)}
        </h2>
        <p className="text-ink-secondary mt-1 text-[0.8125rem]">{B.hint}</p>
      </div>
      {!confirmed && (
        <ScanInput
          id="bin-short-location"
          label={L.shortScanLocation}
          placeholder={L.scanLocationPlaceholder}
          hint={shelf ? B.shelfScanHint(scope.shelf) : L.shortScanHint(scope.location)}
          maxLength={PICK_LINE_LIMITS.codeMax}
          feedback={scan.feedback}
          submitLabel={L.scanLocationConfirm}
          onScan={scan.onScan}
        />
      )}
      <fieldset className="max-h-72 space-y-1.5 overflow-y-auto">
        <legend className="sr-only">{L.targetLpn}</legend>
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
              {/* Theo kệ: thùng nằm ở nhiều bin — ghi bin để đối chiếu tem */}
              {shelf && (
                <span className={`text-ink-tertiary block text-xs ${MONO}`}>
                  {line.locationCode}
                </span>
              )}
              {report.errors[line.lineId] && (
                <span role="alert" className="text-danger block text-xs">
                  {report.errors[line.lineId]}
                </span>
              )}
            </span>
          </label>
        ))}
      </fieldset>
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
      {/* Lý do = nút gửi: chỉ hai giá trị, bấm một lần (đeo găng) */}
      <div className="grid grid-cols-2 gap-2">
        {SHORT_PICK_REASONS.map((reason) => (
          <Button
            key={reason}
            type="button"
            variant={reason === "NOT_FOUND" ? "default" : "outline"}
            disabled={!confirmed || chosen.length === 0 || report.pending}
            onClick={() =>
              void report.submit(chosen, reason).then((result) => {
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
