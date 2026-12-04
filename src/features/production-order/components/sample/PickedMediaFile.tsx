"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";

import { PRODUCTION_LABELS } from "@/constants";

import { Button } from "@/components/ui/button";

import type { SampleUploadState } from "./useSampleUpload";
import type { ReactNode } from "react";

const S = PRODUCTION_LABELS.sample;
interface Props {
  file: File;
  disabled?: boolean;
  state?: SampleUploadState;
  onRemove: () => void;
  onRetry?: () => void;
  /** D137: ô chọn SKU của tệp (hoặc chữ SKU cố định). */
  sku?: ReactNode;
}

/** Object URL belongs to this mounted File, revoked on removal, replacement and unmount. */
export function PickedMediaFile({ file, disabled, state, onRemove, onRetry, sku }: Props) {
  const image = useRef<HTMLImageElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const element = image.current ?? video.current;
    if (element) element.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <li className="flex items-center gap-2 py-1">
      {file.type.startsWith("video/") ? (
        <video
          ref={video}
          aria-label={file.name}
          controls
          playsInline
          preload="metadata"
          className="size-20 object-contain"
        />
      ) : (
        // Local blob URL is owned by the effect, not a remote image for Next optimization.
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={image} alt={file.name} className="size-20 object-contain" />
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <span className="text-ink-primary block truncate">{file.name}</span>
        {sku}
        <p
          role={state?.state === "error" ? "alert" : "status"}
          className="text-ink-secondary text-xs"
        >
          {state?.state === "error"
            ? state.error
            : state?.state === "success"
              ? S.uploadDone
              : state?.state === "uploading"
                ? S.uploadActive
                : S.uploadReady}
        </p>
      </div>
      {state?.state === "error" && onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          aria-label={S.retryFile(file.name)}
          onClick={onRetry}
        >
          {S.retryFile(file.name)}
        </Button>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={S.removeFile(file.name)}
        disabled={disabled}
        onClick={onRemove}
      >
        <X className="size-3.5" aria-hidden />
      </Button>
    </li>
  );
}
