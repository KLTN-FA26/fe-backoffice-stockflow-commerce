"use client";

import { Paperclip } from "lucide-react";
import { useId, useRef, useState } from "react";

import { PRODUCTION_LABELS, SAMPLE_MEDIA_ACCEPT, SAMPLE_SKU_LABELS } from "@/constants";

import { sampleFileProblems } from "@/features/production-order/sample-files";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { Button } from "@/components/ui/button";

import { FileSkuSelect } from "./FileSkuSelect";
import { PickedMediaFile } from "./PickedMediaFile";

import type { SampleUploadState } from "./useSampleUpload";
import type { SkuOption } from "@/features/production-order/sample-skus";

const S = PRODUCTION_LABELS.sample;
const K = SAMPLE_SKU_LABELS;

/** D137: SKU của từng tệp. Một SKU → gắn sẵn (chỉ hiện chữ); nhiều SKU → mỗi tệp một ô chọn + "gán tất cả". */
export interface FileSkus {
  options: readonly SkuOption[];
  chosen: ReadonlyMap<File, string>;
  onChoose: (file: File, lineId: string) => void;
  onChooseAll: (lineId: string) => void;
}

/**
 * Chọn ảnh / video mẫu (nhiều tệp). Kiểm loại / dung lượng / số tệp ngay khi chọn; danh sách có nút bỏ từng tệp.
 * Bấm nút → mở hộp chọn tệp của hệ điều hành (ô `input` ẩn có nhãn cho trình đọc màn hình).
 */
export function MediaPicker({
  files,
  onChange,
  disabled,
  states,
  onRetry,
  skus,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
  states?: Map<File, SampleUploadState>;
  onRetry?: (file: File) => void;
  skus?: FileSkus;
}) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [problems, setProblems] = useState<string[]>([]);
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <label htmlFor={inputId} className={FIELD_LABEL_CLASS}>
          {S.files}{" "}
          <span className="text-danger" aria-hidden="true">
            *
          </span>
        </label>
        <input
          ref={input}
          id={inputId}
          type="file"
          multiple
          accept={SAMPLE_MEDIA_ACCEPT}
          className="sr-only"
          disabled={disabled}
          onChange={(event) => {
            const next = [...files];
            const rejected: string[] = [];
            for (const file of Array.from(event.target.files ?? [])) {
              const errors = sampleFileProblems([...next, file]);
              if (errors.length) rejected.push(...errors);
              else next.push(file);
            }
            setProblems(rejected);
            onChange(next);
            event.target.value = "";
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => input.current?.click()}
        >
          <Paperclip className="size-3.5" /> {S.pickFiles}
        </Button>
      </div>
      <p className="text-ink-tertiary text-xs">{S.filesHint}</p>
      {skus && skus.options.length > 1 && files.length > 1 && (
        <FileSkuSelect
          options={skus.options}
          value={undefined}
          onChange={skus.onChooseAll}
          label={K.assignAll}
          placeholder={K.assignAllPlaceholder}
          disabled={disabled}
        />
      )}
      {files.length > 0 && (
        <ul className="divide-y divide-(--table-line) text-[0.8125rem]">
          {files.map((file, index) => (
            <PickedMediaFile
              key={index}
              file={file}
              disabled={disabled}
              state={states?.get(file)}
              onRemove={() => onChange(files.filter((_, i) => i !== index))}
              onRetry={onRetry ? () => onRetry(file) : undefined}
              sku={
                skus && skus.options.length > 0 ? (
                  <FileSkuSelect
                    options={skus.options}
                    value={skus.chosen.get(file)}
                    onChange={(lineId) => skus.onChoose(file, lineId)}
                    label={PRODUCTION_LABELS.detail.lineColumns.sku}
                    ariaLabel={K.skuField(file.name)}
                    disabled={disabled}
                  />
                ) : undefined
              }
            />
          ))}
        </ul>
      )}
      {problems.map((problem, index) => (
        // Hai tệp trùng tên cùng lỗi cho cùng một câu — khoá theo vị trí
        <p key={index} role="alert" className="text-danger text-xs">
          {problem}
        </p>
      ))}
    </div>
  );
}
