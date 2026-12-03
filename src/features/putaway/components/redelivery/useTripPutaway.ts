"use client";

import { useState } from "react";

import { PUTAWAY_EXECUTE_LABELS } from "@/constants";
import { cartonsToPutAway, chosenBin, optionsOf } from "@/features/putaway/redelivery-selectors";
import { useTripBinOptions } from "@/features/putaway/redelivery-queries";
import { placementErrorMessage } from "@/features/putaway/trip-errors";
import { useAssignTripBin, usePlaceTripCarton } from "@/features/putaway/trip-mutations";

import { useSequentialRun } from "./useSequentialRun";

import type { PutawayTrip, PutawayTripCarton } from "@/features/putaway/types";

const L = PUTAWAY_EXECUTE_LABELS;

/**
 * Thao tác của danh sách LPN cần cất: chọn ô kệ (BE dời chỗ giữ), cất một thùng (lệnh đặt thùng của chuyến, BE kiểm
 * sức chứa dưới khoá ô kệ) và "Cất toàn bộ" — lần lượt, từng thùng một, chỉ thùng còn trên xe, với ô kệ của từng dòng.
 * Lỗi giữ theo LPN để hiện trên đúng dòng và thử lại; dòng chỉ thành "Đã cất" khi BE trả chuyến mới.
 */
export function useTripPutaway(trip: PutawayTrip, editable: boolean, onStale: () => void) {
  const binOptions = useTripBinOptions(trip.id, editable);
  const place = usePlaceTripCarton();
  const assign = useAssignTripBin();
  const sequential = useSequentialRun();
  const [processing, setProcessing] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState<{ ok: number; failed: number } | null>(null);

  const setError = (lpn: string, message: string | null) =>
    setErrors(({ [lpn]: _old, ...rest }) => (message ? { ...rest, [lpn]: message } : rest));
  const binOf = (carton: PutawayTripCarton) =>
    chosenBin(carton, optionsOf(binOptions.data, carton));

  const putOne = async (carton: PutawayTripCarton) => {
    const bin = binOf(carton);
    if (!bin) {
      setError(carton.lpn, L.noBin);
      throw new Error(L.noBin);
    }
    setProcessing(carton.lpn);
    try {
      await place.mutateAsync({
        tripId: trip.id,
        values: { locationCode: bin.locationCode, lpn: carton.lpn },
      });
      setError(carton.lpn, null);
      return bin.locationCode;
    } catch (error: unknown) {
      const result = placementErrorMessage(error, carton.lpn);
      setError(carton.lpn, result.message);
      if (result.stale) onStale();
      throw error;
    } finally {
      setProcessing(null);
    }
  };

  const putAll = async () => {
    setSummary(null);
    const remaining = cartonsToPutAway(trip);
    const byLpn = new Map(remaining.map((c) => [c.lpn, c]));
    const results = await sequential.run(
      remaining.map((c) => c.lpn),
      async (lpn) => {
        const carton = byLpn.get(lpn);
        if (carton) await putOne(carton);
      },
      (error) => placementErrorMessage(error, "").message,
    );
    setSummary({
      ok: results.filter((r) => r.ok).length,
      failed: results.filter((r) => !r.ok).length,
    });
  };

  const choose = (carton: PutawayTripCarton, locationCode: string) =>
    assign.mutate(
      { tripId: trip.id, lpn: carton.lpn, locationCode },
      {
        onSuccess: () => setError(carton.lpn, null),
        onError: (error) => setError(carton.lpn, placementErrorMessage(error, carton.lpn).message),
      },
    );

  return {
    binOptions,
    binOf,
    putOne,
    putAll,
    choose,
    processing,
    errors,
    summary,
    progress: sequential.progress,
    running: sequential.running,
    busy: sequential.running || place.isPending || assign.isPending,
  };
}
