"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Play, ScanLine } from "lucide-react";
import { useForm } from "react-hook-form";

import { PUTAWAY_TRIP_LABELS } from "@/constants";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";
import { tripErrorMessage } from "@/features/putaway/trip-errors";
import { useDepartTrip, useLoadTripCarton } from "@/features/putaway/trip-mutations";
import { tripLoadInputSchema } from "@/features/putaway/trip-schemas";

import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { tripCallbacks } from "./useTripAction";

import type { PutawayTrip, TripLoadValues } from "@/features/putaway/types";

const L = PUTAWAY_TRIP_LABELS.load;
const FIELD = "trip-load-lpn";

/**
 * Thanh quét xếp thùng lên xe (LOADING, docs 05 §4.5 bước 11) — vùng làm việc chính, chạy hết bề ngang: ô quét LPN to bên
 * trái (Enter là xếp, con trỏ ở lại ô để quét thùng kế tiếp), "Bắt đầu đi cất" bên phải cùng hàng. Nút đi khoá khi xe
 * rỗng (§5: cần ≥ 1 thùng).
 */
export function TripLoadCard({
  trip,
  departBlocked,
  onStale,
}: {
  trip: PutawayTrip;
  departBlocked: boolean;
  onStale: () => void;
}) {
  const load = useLoadTripCarton();
  const depart = useDepartTrip();
  const [attempt] = useState(() => createIdempotencyAttempt());
  const form = useForm<TripLoadValues>({
    resolver: zodResolver(tripLoadInputSchema),
    defaultValues: { lpn: "" },
  });
  const submit = form.handleSubmit(({ lpn }) => {
    if (load.isPending) return;
    load.mutate(
      { tripId: trip.id, lpn, idempotencyKey: attempt.keyFor({ tripId: trip.id, lpn }) },
      {
        onSuccess: () => {
          attempt.reset();
          form.reset({ lpn: "" });
          document.getElementById(FIELD)?.focus();
        },
        onError: (error) => {
          attempt.reset();
          const result = tripErrorMessage(error);
          if (result.stale) {
            toast.error(result.message);
            onStale();
          } else form.setError("lpn", { type: "server", message: result.message });
        },
      },
    );
  });
  const field = form.register("lpn", { onChange: () => form.clearErrors("lpn") });
  const error = form.formState.errors.lpn?.message;
  const messageId = error ? `${FIELD}-error` : `${FIELD}-hint`;
  return (
    <section
      aria-label={L.title}
      className="border-border-default bg-bg-surface mb-6 space-y-4 rounded-(--section-radius) border p-5 shadow-(--card-shadow)"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden
            className="bg-accent/10 text-accent grid size-10 shrink-0 place-items-center rounded-[var(--r-md)]"
          >
            <ScanLine className="size-5" />
          </span>
          <div className="min-w-0">
            <label htmlFor={FIELD} className="text-ink-primary text-[0.9375rem] font-semibold">
              {L.field}
            </label>
            <p id={`${FIELD}-hint`} className="text-ink-tertiary text-xs">
              {L.hint}
            </p>
          </div>
        </div>
        <span className="border-border-default bg-bg-subtle text-ink-secondary rounded-full border px-3 py-1 text-xs font-medium tabular-nums">
          {L.onCart(trip.cartons.length)}
        </span>
      </div>
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_15rem]">
        <form onSubmit={(event) => void submit(event)} noValidate className="space-y-1.5">
          <div className="relative">
            <ScanLine
              aria-hidden
              className="text-ink-tertiary pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2"
            />
            <Input
              id={FIELD}
              autoComplete="off"
              spellCheck={false}
              autoFocus
              placeholder={L.placeholder}
              aria-invalid={error ? true : undefined}
              aria-describedby={messageId}
              // Tự bôi đen khi focus để lần quét sau ghi đè mã cũ — máy quét không xoá giúp
              onFocus={(event) => event.currentTarget.select()}
              className="border-border-strong bg-bg-surface dark:bg-bg-surface focus-visible:border-brand focus-visible:ring-brand/20 h-14 rounded-[var(--r-md)] pr-20 pl-12 font-[family-name:var(--font-mono)] text-lg tracking-wide tabular-nums md:text-lg"
              {...field}
            />
            <kbd className="border-border-default bg-bg-subtle text-ink-tertiary pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded-[var(--r-sm)] border px-2 py-0.5 font-sans text-xs">
              {L.enterKey}
            </kbd>
          </div>
          {error && (
            <p id={`${FIELD}-error`} role="alert" className="text-danger text-xs">
              {error}
            </p>
          )}
        </form>
        <div className="space-y-1.5">
          <Button
            type="button"
            disabled={departBlocked || depart.isPending}
            onClick={() => depart.mutate({ tripId: trip.id }, tripCallbacks(onStale))}
            className="bg-brand text-ink-inverse hover:bg-brand-hover hover:text-ink-inverse disabled:border-border-default disabled:bg-bg-muted disabled:text-ink-tertiary h-14 w-full rounded-[var(--r-md)] border border-transparent text-sm font-semibold disabled:opacity-100"
          >
            {depart.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Play className="size-4" />
            )}
            {L.depart}
          </Button>
          <p className="text-ink-tertiary text-center text-xs">
            {departBlocked ? L.emptyCart : L.departHint}
          </p>
        </div>
      </div>
    </section>
  );
}
