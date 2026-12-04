"use client";

import { useState } from "react";

import { PRODUCTION_LABELS } from "@/constants";

import { productionOrderErrorMessage } from "@/features/production-order/errors";
import { useAddSampleMedia, useOpenSampleRound } from "@/features/production-order/sample-hooks";

import { useSampleUpload } from "./useSampleUpload";

import type { SampleMediaMode } from "./SampleMediaDialog";
import type { ReprintReason } from "@/constants";
import type { SampleRounds } from "@/features/production-order/sample-schemas";

const S = PRODUCTION_LABELS.sample;
interface Props {
  mode: SampleMediaMode;
  view: SampleRounds;
  roundId?: string;
  onClose: () => void;
}
export function useSampleSubmit({ mode, view, roundId, onClose }: Props) {
  const open = useOpenSampleRound();
  const add = useAddSampleMedia();
  const upload = useSampleUpload(view.productionOrderId);
  const { uploadAll, settleFailure, progress } = upload;
  const [error, setError] = useState<string | null>(null);
  const busy = progress !== null || open.isPending || add.isPending;
  /** `lineIds`: SKU của từng tệp, cùng thứ tự (D137); rỗng = đơn một SKU / BE cũ — không gửi. */
  const submit = async (
    files: File[],
    lineIds: string[],
    reason: ReprintReason | null,
    sentOn: string,
  ) => {
    setError(null);
    let uploadIds: string[];
    try {
      uploadIds = await uploadAll(files);
    } catch (failure: unknown) {
      setError(failure instanceof Error ? failure.message : S.uploadFailed(""));
      return;
    }
    const handlers = {
      onSuccess: onClose,
      onError: (failure: unknown) => {
        settleFailure(failure);
        setError(productionOrderErrorMessage(failure));
      },
    };
    if (mode === "add") {
      if (roundId)
        add.mutate(
          {
            orderId: view.productionOrderId,
            roundId,
            uploadIds,
            productionOrderLineIds: lineIds,
          },
          handlers,
        );
    } else
      open.mutate(
        {
          orderId: view.productionOrderId,
          uploadIds,
          productionOrderLineIds: lineIds,
          physicalSampleSentOn: sentOn || null,
          // BR-24: vòng 1 không có lý do in lại
          reprintReason: mode === "reprint" ? reason : null,
        },
        handlers,
      );
  };

  return { ...upload, submit, error, busy };
}
