"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { FREIGHT_BOOKING_LABELS as FB } from "@/constants/labels-freight";
import { FREIGHT_NOTE_MAX } from "@/constants/numbers";

import { formatMoney } from "@/lib/format/money";

import { pickupInstant } from "@/features/shipping/booking";
import { shippingErrorMessage } from "@/features/shipping/errors";
import { useRequestFreightOverrun } from "@/features/shipping/freight-mutations";
import { freightOverrunNoteFormSchema } from "@/features/shipping/freight-schemas";

import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { Textarea } from "@/components/ui/textarea";

import type { FreightOverrunNoteValues, Load } from "@/features/shipping/types";

/**
 * Gửi Quản lý kinh doanh duyệt giá xe vượt ngân sách chuyến (QUYET-DINH VC-12; HOP-DONG-API §3.4 F5): lời xin bắt buộc
 * (≤ 500 ký tự), hãng và giá đang đặt lấy từ hộp đặt xe — hãng API: BE tự lấy giá như lúc đặt (cùng giờ hẹn, thứ tự điểm
 * giao), hãng khác: giá Điều phối gõ, chưa VAT. `requestId` cố định cho một lần mở: gửi lại sau lỗi mạng nhận về cùng yêu
 * cầu. Backend phải re-check (quyền `fulfillment-dispatch:UPDATE`, ngưỡng, yêu cầu đang chờ).
 */
export function FreightOverrunRequestDialog({
  load,
  carrierId,
  apiBooking,
  agreedPrice,
  pickupAt,
  stops,
  price,
  onClose,
}: {
  load: Pick<Load, "loadId" | "code">;
  carrierId: string;
  apiBooking: boolean;
  agreedPrice: number | undefined;
  /** Giờ hẹn của ô `DateTimePicker` (giờ Việt Nam). */
  pickupAt: string | undefined;
  stops: readonly string[];
  /** Giá đang đặt (chưa VAT) để nhắc trong mô tả. */
  price: number | null;
  onClose: () => void;
}) {
  const [requestId] = useState(() => crypto.randomUUID());
  const [error, setError] = useState<string | null>(null);
  const request = useRequestFreightOverrun();
  const form = useForm<FreightOverrunNoteValues>({
    resolver: zodResolver(freightOverrunNoteFormSchema),
    mode: "onChange",
    defaultValues: { note: "" },
  });
  const noteError = form.formState.errors.note?.message;
  const submit = form.handleSubmit(({ note }) => {
    setError(null);
    request.mutate(
      {
        loadId: load.loadId,
        body: {
          requestId,
          carrierId,
          note,
          ...(apiBooking
            ? {
                pickupAt: pickupInstant(pickupAt),
                stopShipmentIds: stops.length > 0 ? [...stops] : undefined,
              }
            : { agreedPrice }),
        },
      },
      { onSuccess: onClose, onError: (e) => setError(shippingErrorMessage(e)) },
    );
  });

  return (
    <FormDialog open onOpenChange={(next) => !next && !request.isPending && onClose()}>
      <FormDialogBody
        title={FB.requestTitle(load.code)}
        description={
          price == null
            ? FB.requestDescription
            : FB.requestDescriptionPrice(formatMoney(price, "VND"))
        }
        submitLabel={FB.requestSubmit}
        canSubmit={form.formState.isValid}
        isPending={request.isPending}
        error={error}
        onSubmit={() => void submit()}
        onCancel={() => !request.isPending && onClose()}
      >
        <FormField
          id="freight-request-note"
          label={FB.requestNote}
          required
          error={noteError}
          hint={FB.requestNoteHint}
        >
          <Textarea
            {...fieldA11y("freight-request-note", noteError, true)}
            rows={3}
            maxLength={FREIGHT_NOTE_MAX}
            autoFocus
            className={FORM_TEXTAREA_CLASS}
            {...form.register("note")}
          />
        </FormField>
      </FormDialogBody>
    </FormDialog>
  );
}
