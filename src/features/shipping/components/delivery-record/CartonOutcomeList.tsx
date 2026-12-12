"use client";

import { useFormContext } from "react-hook-form";

import {
  DELIVERY_RECORD_DIALOG_LABELS as D,
  DELIVERY_RECORD_FIELD_MESSAGES as MSG,
} from "@/constants";
import { cartonTally } from "@/features/shipping/delivery-record-selectors";

import { FieldError } from "../primitives";
import { CartonOutcomeRow } from "./CartonOutcomeRow";

import type { DeliveryFormFields, DeliveryFormState } from "./delivery-form-state";

/**
 * Phần "Từng thùng" (hợp đồng P5: đủ MỌI thùng của lô trên chuyến): có ngoại lệ → chọn từng thùng; khách từ chối cả lô → mọi
 * thùng "Từ chối", chỉ nhập lý do + ảnh. Tải thùng lỗi thì báo, không cho lưu.
 */
export function CartonOutcomeList({
  state,
  shipmentId,
}: {
  state: DeliveryFormState;
  shipmentId: string;
}) {
  const form = useFormContext<DeliveryFormFields>();
  const { cartonsQuery, cartons } = state;
  const refusedAll = state.result === "FAILED";
  const tally = cartonTally(state.cartonValues);
  const error = form.formState.errors.cartons;
  // §5.1: có ngoại lệ cần cả thùng nhận lẫn thùng từ chối / thiếu — nói ngay khi chọn, không chờ bấm lưu
  const badShape =
    !refusedAll &&
    cartons.length > 0 &&
    (tally.received === 0 || tally.refused + tally.missing === 0);
  return (
    <section aria-labelledby="record-cartons-title" className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="record-cartons-title" className="text-ink-primary text-[0.8125rem] font-semibold">
          {D.cartons} ({cartons.length})
        </h3>
        <span className="text-ink-secondary text-xs tabular-nums">
          {D.tally(tally.received, tally.refused, tally.missing)}
        </span>
      </div>
      <p className="text-ink-secondary text-xs">
        {refusedAll ? D.cartonsRefusedHint : D.cartonsHint}
      </p>
      {cartonsQuery.isPending && <p className="text-ink-tertiary text-xs">{D.cartonsLoading}</p>}
      {cartonsQuery.isError && (
        <p role="alert" className="text-danger text-xs">
          {D.cartonsFailed}
        </p>
      )}
      {cartons.length > 0 && (
        <ul className="divide-border-default border-border-default divide-y rounded-[var(--r-sm)] border">
          {cartons.map((carton, index) => (
            <CartonOutcomeRow
              key={carton.packageId}
              state={state}
              carton={carton}
              index={index}
              shipmentId={shipmentId}
              refusedAll={refusedAll}
            />
          ))}
        </ul>
      )}
      {badShape && <p className="text-ink-secondary text-xs">{MSG.exceptionShape}</p>}
      <FieldError>{error?.message ?? error?.root?.message}</FieldError>
    </section>
  );
}
