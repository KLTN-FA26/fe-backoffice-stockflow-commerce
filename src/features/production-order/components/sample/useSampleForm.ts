"use client";

import { useState } from "react";

import { PRODUCTION_LABELS, SAMPLE_SKU_LABELS } from "@/constants";

import { sampleFileProblems } from "@/features/production-order/sample-files";
import { openRoundInput } from "@/features/production-order/sample-schemas";
import { lineIdsForFiles, uploadableSkus } from "@/features/production-order/sample-skus";

import type { ReprintReason } from "@/constants";
import type { SampleRounds } from "@/features/production-order/sample-schemas";
import type { SampleUploadMode } from "@/features/production-order/sample-skus";
import type { FileSkus } from "./MediaPicker";

const S = PRODUCTION_LABELS.sample;
const K = SAMPLE_SKU_LABELS;

/**
 * Trạng thái hộp tải mẫu: tệp, SKU của từng tệp (D137), lý do in lại, ngày gửi mẫu vật — và vì sao nút gửi còn khoá
 * (một câu, theo thứ tự người dùng làm: tệp → sửa tệp → SKU → lý do).
 */
export function useSampleForm(mode: SampleUploadMode, view: SampleRounds, roundId?: string) {
  const [files, setFiles] = useState<File[]>([]);
  const [chosen, setChosen] = useState<ReadonlyMap<File, string>>(new Map());
  const [reason, setReason] = useState<ReprintReason | null>(null);
  const [sentOn, setSentOn] = useState("");
  const options = uploadableSkus(view, mode, roundId);
  // BE D137 gửi `lines` mà vòng này không còn SKU nào nhận thêm ảnh → không gửi được (BE trả SAMPLE_ROUND_LINE_NOT_FOUND)
  const noSku = view.lines.length > 0 && options.length === 0;
  const lineIds = lineIdsForFiles(files, chosen, options);
  // BR-24: vòng in lại bắt buộc lý do; ngày gửi mẫu vật không sau hôm nay.
  const round = openRoundInput(mode === "reprint").safeParse({
    reprintReason: reason,
    physicalSampleSentOn: sentOn,
  });
  const sentOnError = round.error?.issues.find((i) => i.path[0] === "physicalSampleSentOn");
  const fileProblems = sampleFileProblems(files).length > 0;
  const missing = noSku
    ? K.noSkuToUpload
    : files.length === 0
      ? S.missingFile
      : fileProblems
        ? S.fixFiles
        : lineIds === null
          ? K.missingSku
          : mode === "reprint" && !reason
            ? S.missingReason
            : null;
  const valid =
    missing === null &&
    lineIds !== null &&
    (mode === "add" ? roundId !== undefined : round.success);
  const skus: FileSkus = {
    options,
    chosen,
    onChoose: (file, lineId) => setChosen((before) => new Map(before).set(file, lineId)),
    onChooseAll: (lineId) => setChosen(new Map(files.map((file) => [file, lineId]))),
  };
  return {
    files,
    setFiles,
    skus,
    lineIds: lineIds ?? [],
    reason,
    setReason,
    sentOn,
    setSentOn,
    sentOnError: sentOnError?.message,
    missing,
    valid,
  };
}
