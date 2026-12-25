"use client";

import { useState } from "react";

import { SHIPPING_LIMITS, UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { handoverRefusalOf, shippingErrorMessage } from "@/features/shipping/errors";
import { handoverBlockedOrders } from "@/features/shipping/handover-blocks";
import { handoverConfirmInputSchema } from "@/features/shipping/input-schemas";
import { useHandoverLoad } from "@/features/shipping/mutations";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";

import { HandoverBlockedNotice } from "./HandoverBlockedNotice";

import type { HandoverRefusal } from "@/features/shipping/errors";
import type { HandoverWarning, Load, PackDocument } from "@/features/shipping/types";

const P = UI_LABELS.shipping.pack;

/** Tên chứng từ trên màn: theo `kind` (hoặc phần đầu của `key`), kèm mã (số phiếu, mã lô). */
export function documentLabel(document: PackDocument): string {
  const kind = document.kind ?? document.key.split(":")[0] ?? "";
  const ref = document.refCode ?? "";
  switch (kind) {
    case "ISSUE_VOUCHER":
      return P.documentLabel.ISSUE_VOUCHER(ref);
    case "MANIFEST":
      return P.documentLabel.MANIFEST();
    case "DELIVERY_NOTE":
      return P.documentLabel.DELIVERY_NOTE(ref);
    case "LOADING_SHEET":
      return P.documentLabel.LOADING_SHEET();
    default:
      return P.documentFallback(ref);
  }
}

interface HandoverDialogProps {
  load: Load;
  onClose: () => void;
  /** Chuyến đã sang DISPATCHED — màn hiện kết quả. */
  onDone: (load: Load) => void;
  /** BE từ chối vì một lô cụ thể → màn đánh dấu lô đó (kể cả sau khi đóng hộp). */
  onRefused: (refusal: HandoverRefusal) => void;
}

/**
 * Xác nhận bàn giao (SPEC 04/12/2026 §6.2, docs 09 §4.2 bước 8; XUAT4-TICK): một ô tick cho MỖI chứng từ của lần in gần nhất
 * (02-VT từng đơn, biên bản bàn giao, biên bản giao nhận từng lô, sơ đồ xếp), ghi chú tuỳ chọn, nút "Xác nhận bàn giao" chỉ
 * mở khi tick đủ. Chữ ký nằm trên giấy: không ô người ký / mã biên bản. Gửi `version` của chuyến lúc MỞ hộp thoại (BE 409
 * OPTIMISTIC_LOCK nếu đã đổi), `printId`, khoá mọi chứng từ. BE từ chối cả xe (LOAD_HANDOVER_BLOCKED) thì liệt kê từng đơn chặn
 * (BR-18). Backend phải re-check (BR-18, BR-37).
 */
export function HandoverDialog({ load, onClose, onDone, onRefused }: HandoverDialogProps) {
  const pack = load.documentPack;
  const documents = pack?.documents ?? [];
  const keys = documents.map((document) => document.key);
  const handover = useHandoverLoad({ onSuccess: onDone });
  // null sau OPTIMISTIC_LOCK: lần xác nhận kế tiếp lấy phiên bản đã tải lại (sau khi người dùng xem lại)
  const [version, setVersion] = useState<number | null>(load.version);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [blockedOrders, setBlockedOrders] = useState<readonly HandoverWarning[] | null>(null);
  const allTicked = keys.length > 0 && keys.every((key) => ticked.has(key));

  const toggle = (key: string, checked: boolean) =>
    setTicked((current) => {
      const next = new Set(current);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });

  const submit = () => {
    if (!pack) return;
    const parsed = handoverConfirmInputSchema(keys).safeParse({
      confirmedDocuments: [...ticked],
      note,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? null);
      return;
    }
    setError(null);
    setBlockedOrders(null);
    handover.mutate(
      {
        loadId: load.loadId,
        version: version ?? load.version,
        printId: pack.printId,
        // MỌI chứng từ của lần in (BE 409 LOAD_DOCUMENTS_NOT_CONFIRMED nếu thiếu hoặc thừa)
        confirmedDocuments: keys,
        note: parsed.data.note,
      },
      { onError: onSubmitError },
    );
  };

  const onSubmitError = (failure: unknown) => {
    const orders = handoverBlockedOrders(failure);
    setBlockedOrders(orders ?? null);
    // Danh sách đơn chặn đã có khối riêng ở trên — không lặp câu lỗi chung
    setError(orders ? null : shippingErrorMessage(failure));
    // Chuyến đã đổi trong lúc xem → bỏ tick: người dùng xem lại bộ chứng từ (đã tải lại phía sau) rồi tick lại mới xác nhận tiếp được
    if (failure instanceof ApiError && failure.code === "OPTIMISTIC_LOCK") {
      setVersion(null);
      setTicked(new Set());
      return;
    }
    const named = handoverRefusalOf(failure);
    if (named) onRefused(named);
  };

  return (
    // Đang gửi thì không cho đóng: đóng giữa chừng sẽ mất thông báo lỗi
    <FormDialog open onOpenChange={(next) => !next && !handover.isPending && onClose()}>
      <FormDialogBody
        title={`${P.confirm} · ${load.code}`}
        submitLabel={P.confirm}
        // Bộ đã đổi sau lần in (`current` false) thì không tick xác nhận được: phải in lại trước
        canSubmit={allTicked && !!pack?.current}
        isPending={handover.isPending}
        error={error}
        onSubmit={submit}
        onCancel={() => !handover.isPending && onClose()}
      >
        {blockedOrders && (
          <HandoverBlockedNotice
            orders={blockedOrders}
            load={{ loadId: load.loadId, code: load.code }}
          />
        )}
        {pack && !pack.current && (
          <p role="alert" className="text-warning-ink text-[0.8125rem]">
            {P.outdated}
          </p>
        )}
        <ul aria-label={P.documentsAria} className="space-y-2">
          {documents.map((document) => (
            <li key={document.key}>
              <label className="text-ink-primary flex items-start gap-2 text-[0.875rem]">
                <Checkbox
                  checked={ticked.has(document.key)}
                  onCheckedChange={(checked) => toggle(document.key, checked === true)}
                  className="mt-0.5"
                />
                <span>{documentLabel(document)}</span>
              </label>
            </li>
          ))}
        </ul>
        <div>
          <Label htmlFor="handover-note" className={`${FIELD_LABEL_CLASS} mb-1 block`}>
            {P.note}
          </Label>
          <Textarea
            id="handover-note"
            rows={2}
            maxLength={SHIPPING_LIMITS.noteMax}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className={FORM_TEXTAREA_CLASS}
          />
        </div>
      </FormDialogBody>
    </FormDialog>
  );
}
