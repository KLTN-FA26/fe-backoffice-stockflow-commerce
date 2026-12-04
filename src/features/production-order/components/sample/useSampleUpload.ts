"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { PRODUCTION_LABELS } from "@/constants";

import { ApiError } from "@/lib/api/error";

import { uploadSampleMedia } from "@/features/production-order/sample-api";

const S = PRODUCTION_LABELS.sample;
export interface SampleUploadState {
  state: "uploading" | "success" | "error";
  error?: string;
}

/** Continue after a failed file; retain successful ids for retry and BE replay after a lost response. */
export function useSampleUpload(orderId: string) {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [states, setStates] = useState(new Map<File, SampleUploadState>());
  const controller = useRef<AbortController | null>(null);
  const uploaded = useRef(new Map<File, string>());
  useEffect(() => () => controller.current?.abort(), []);

  const uploadAll = useCallback(
    async (files: readonly File[]): Promise<string[]> => {
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;
      const ids: string[] = [];
      let failed = false;
      setProgress({ done: 0, total: files.length });
      const update = (file: File, state: SampleUploadState) => {
        if (!current.signal.aborted) setStates((before) => new Map(before).set(file, state));
      };
      try {
        for (const [index, file] of files.entries()) {
          if (current.signal.aborted) throw new Error(S.uploadIncomplete);
          update(file, { state: "uploading" });
          try {
            const id =
              uploaded.current.get(file) ??
              (await uploadSampleMedia(orderId, file, undefined, current.signal));
            if (current.signal.aborted) throw new Error(S.uploadIncomplete);
            uploaded.current.set(file, id);
            ids.push(id);
            update(file, { state: "success" });
          } catch (error: unknown) {
            if (current.signal.aborted) throw error;
            failed = true;
            update(file, { state: "error", error: S.uploadFailed(file.name) });
          }
          if (!current.signal.aborted) setProgress({ done: index + 1, total: files.length });
        }
        if (failed) throw new Error(S.uploadIncomplete);
        return ids;
      } finally {
        if (!current.signal.aborted) setProgress(null);
      }
    },
    [orderId],
  );

  const settleFailure = useCallback((failure: unknown) => {
    if (failure instanceof ApiError && failure.status >= 400 && failure.status < 500) {
      uploaded.current.clear();
      setStates(new Map());
    }
  }, []);
  const retryFile = async (file: File) => {
    try {
      await uploadAll([file]);
    } catch {
      /* Per-file error is shown beside the preview. */
    }
  };
  return { uploadAll, settleFailure, progress, states, retryFile };
}
