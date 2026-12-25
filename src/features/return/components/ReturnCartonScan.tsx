"use client";

import { useRef, useState } from "react";
import { ScanLine } from "lucide-react";

import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { RETURN_RECEIVING_LABELS } from "@/constants/labels-return-receiving";
import { RETURN_LIMITS } from "@/constants/returns";
import { useScanInput } from "@/hooks/use-scan-input";
import { Card } from "@/components/shared/Card";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Notice } from "@/components/shared/Notice";
import { Input } from "@/components/ui/input";

import { useScanReturnCarton } from "../mutations";
import { lpnKey } from "../receiving";
import { scanProblem } from "../scan-checks";
import { returnScanErrorMessage } from "../scan-errors";

import { CartonConditionButtons } from "./CartonConditionButtons";
import { OpenedCountField } from "./OpenedCountField";
import { SelectedCartonBox } from "./SelectedCartonBox";

import type { CandidateCarton, ExpectedCarton } from "../types";

const D = RETURN_RECEIPT_LABELS.detail;
const S = RETURN_RECEIVING_LABELS.selected;
type Feedback = { tone: "positive" | "danger"; text: string };
/** Tình trạng / số đếm gắn với thùng đang chọn (`lpn`, null = quét / gõ không chọn). */
type Fields = { lpn: string | null; condition: string; opened: boolean; counted: string };
const blank = (lpn: string | null): Fields => ({ lpn, condition: "", opened: false, counted: "" });

/**
 * Ghi thùng hàng hoàn vào phiếu (docs 03 §4.2 bước 10; BE `POST /goods-receipts/returns/{id}/cartons`) bằng ba cách, cùng
 * một đường gửi: máy quét hoặc gõ LPN rồi Enter (ô quét luôn focus, mode-a §4.3), hoặc "Chọn" một thùng ứng viên rồi
 * "Ghi nhận thùng". Tình trạng thùng (móp, ướt…) gõ trước, gửi kèm thùng kế tiếp. WF-05 TH-4: "Thùng đã mở" mở ô "Số đếm
 * thực tế" (bắt buộc khi bật, không điền sẵn) — gửi `countedQuantity`; tắt = thùng nguyên, không gửi.
 */
export function ReturnCartonScan({
  receiptId,
  expectedCartons,
  candidates,
  selected = null,
  onClearSelected,
}: {
  receiptId: string;
  expectedCartons: readonly ExpectedCarton[];
  /** Phiếu của yêu cầu trả hàng: thùng ứng viên BE gửi (kiểm trước khi gửi). */
  candidates?: readonly CandidateCarton[] | null;
  /** Thùng vừa "Chọn" trong danh sách ứng viên. */
  selected?: CandidateCarton | null;
  /** Có `lpn` = vừa ghi xong thùng đó — chỉ bỏ chọn nếu vẫn đang chọn nó. */
  onClearSelected?: (lpn?: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const selectedLpn = selected?.lpn ?? null;
  const [fields, setFields] = useState(() => blank(selectedLpn));
  // Đổi thùng đang chọn → tình trạng / số đếm của thùng trước không đi theo thùng mới
  if (fields.lpn !== selectedLpn) setFields(blank(selectedLpn));
  const { condition, opened, counted } = fields;
  const patch = (next: Partial<Fields>) => setFields((current) => ({ ...current, ...next }));
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const scan = useScanReturnCarton();
  const onScan = (lpn: string) => {
    // Ô tình trạng / số đếm đang thuộc thùng đã chọn: quét thùng khác thì không gửi kèm chúng
    if (selectedLpn && lpnKey(lpn) !== lpnKey(selectedLpn)) {
      setFeedback({ tone: "danger", text: `${lpn}: ${S.otherSelected(selectedLpn)}` });
      return;
    }
    const problem = scanProblem(candidates, expectedCartons, lpn, opened, counted);
    if (problem) {
      setFeedback({ tone: "danger", text: `${lpn}: ${problem}` });
      return;
    }
    const countedQuantity = opened ? Number(counted) : undefined;
    const sentFor = selectedLpn;
    scan.mutate(
      { id: receiptId, lpn, condition, countedQuantity },
      {
        onSuccess: () => {
          setFeedback({
            tone: "positive",
            text: `${RETURN_RECEIPT_LABELS.success.scanned}: ${lpn}`,
          });
          // Người dùng đã chọn thùng khác trong lúc gửi: giữ nguyên ô của thùng đó
          setFields((current) => (current.lpn === sentFor ? blank(current.lpn) : current));
          onClearSelected?.(lpn);
        },
        onError: (failure) => {
          const text = returnScanErrorMessage(failure, countedQuantity !== undefined);
          setFeedback({ tone: "danger", text: `${lpn}: ${text}` });
        },
      },
    );
  };
  const input = useScanInput(inputRef, { disabled: scan.isPending, onScan });

  return (
    <Card className="space-y-3">
      <h2 className="text-ink-primary flex items-center gap-2 text-sm font-semibold">
        <ScanLine className="size-3.5" aria-hidden /> {D.scan}
      </h2>
      {selected && (
        <SelectedCartonBox
          carton={selected}
          busy={scan.isPending}
          onRecord={() => onScan(selected.lpn)}
          onClear={() => onClearSelected?.()}
        />
      )}
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-1">
          <label htmlFor="rr-scan" className={FIELD_LABEL_CLASS}>
            {D.lpn}
          </label>
          <Input
            id="rr-scan"
            ref={inputRef}
            autoComplete="off"
            maxLength={RETURN_LIMITS.lpnMax}
            placeholder={D.scanPlaceholder}
            className={`${FORM_INPUT_CLASS} font-[family-name:var(--font-mono)]`}
            value={input.value}
            onChange={input.onChange}
            onBlur={input.onBlur}
            onKeyDown={input.onKeyDown}
            disabled={scan.isPending}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="rr-condition" className={FIELD_LABEL_CLASS}>
            {D.condition}
          </label>
          <Input
            id="rr-condition"
            maxLength={RETURN_LIMITS.conditionMax}
            placeholder={D.conditionPlaceholder}
            className={FORM_INPUT_CLASS}
            value={condition}
            onChange={(event) => patch({ condition: event.target.value })}
          />
          <CartonConditionButtons
            value={condition}
            onChange={(next) => patch({ condition: next })}
          />
        </div>
      </div>
      <OpenedCountField
        opened={opened}
        counted={counted}
        onOpenedChange={(next) => patch({ opened: next })}
        onCountedChange={(next) => patch({ counted: next })}
      />
      {feedback && (
        <Notice tone={feedback.tone} live>
          {feedback.text}
        </Notice>
      )}
    </Card>
  );
}
