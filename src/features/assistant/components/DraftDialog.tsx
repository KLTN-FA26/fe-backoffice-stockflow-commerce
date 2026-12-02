"use client";

import { useState } from "react";

import { ASSISTANT_LABELS } from "@/constants/labels-assistant";

import { FormDialog } from "@/components/shared/FormDialog";
import { Notice } from "@/components/shared/Notice";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { CopyTextButton } from "./CopyTextButton";
import { DraftSources, UnverifiedCodes } from "./DraftSources";
import { DraftGenerateButton } from "./DraftGenerateButton";
import { DraftText } from "./DraftText";

import type { ReactNode } from "react";
import type { AssistantDraft } from "../types";

const L = ASSISTANT_LABELS.draft;

export interface DraftDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Mô tả ngắn: soạn cho ai, về chứng từ nào. Chuỗi hoặc node (mã chứng từ bọc mono). */
  description: ReactNode;
  draft: AssistantDraft | null;
  isPending: boolean;
  /** Lỗi đã đổi sang câu tiếng Việt (`assistantErrorMessage`) — hiện trong hộp, không toast. */
  error: string | null;
  /** "Soạn lại": mỗi lần bấm là một lệnh mới (không `Idempotency-Key`). */
  onGenerate: () => void;
  /** Ô điều khiển trước khi soạn (chọn giọng, hướng dẫn…). */
  controls?: ReactNode;
  /** Nút phụ cạnh "Sao chép" (vd "Đưa vào ô nhập"), nhận chữ đang sửa. */
  extraActions?: (text: string) => ReactNode;
  /** Không cho soạn (vd hướng dẫn quá dài) — nút "Soạn" khoá. */
  canGenerate?: boolean;
  /** Lý do khoá nút "Soạn" (vd "Trợ lý đang tắt" khi 503 `ASSISTANT_UNAVAILABLE`) → tooltip trên nút. */
  disabledReason?: string;
}

/**
 * Hộp nháp dùng chung của trợ lý: ô sửa được, "Sao chép", nguồn, mã chưa kiểm, ghi rõ là nháp. Không có nút gửi — người
 * dùng gửi bằng thao tác có sẵn của màn (ADR-0015). Ở lớp `--z-dialog-on-drawer` (qua `FormDialog`), mở được từ drawer.
 */
export function DraftDialog(props: DraftDialogProps) {
  const { open, onOpenChange, title, description, draft, isPending, error } = props;
  return (
    <FormDialog open={open} onOpenChange={onOpenChange} className="sm:max-w-[40rem]">
      <DialogHeader className="border-border-default border-b px-4.5 py-4">
        <DialogTitle className="text-ink-primary font-[family-name:var(--font-display)] text-[1.05rem] leading-tight font-semibold">
          {title}
        </DialogTitle>
        <DialogDescription className="text-ink-secondary text-[0.8125rem]">
          {description}
        </DialogDescription>
      </DialogHeader>
      <div className="max-h-[70vh] min-w-0 space-y-3 overflow-y-auto px-4.5 py-4.5">
        <Notice tone="info">{L.notice}</Notice>
        {props.controls}
        {error && (
          <Notice tone="danger" live>
            {error}
          </Notice>
        )}
        {isPending && !draft ? (
          <div role="status" aria-busy="true" aria-label={L.generating} className="space-y-2">
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : draft ? (
          // `key`: mỗi bản nháp mới thay chữ đang sửa
          <DraftContent
            key={draft.generatedAt ?? draft.text}
            draft={draft}
            extraActions={props.extraActions}
          />
        ) : null}
      </div>
      <DialogFooter className="border-border-default bg-bg-subtle mx-0 mb-0 rounded-b-[var(--r-xl)] border-t px-4.5 py-3.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onOpenChange(false)}
          className="border-border-strong bg-bg-surface text-ink-primary hover:bg-bg-muted rounded-(--r-md)"
        >
          {L.close}
        </Button>
        <DraftGenerateButton
          onGenerate={props.onGenerate}
          isPending={isPending}
          canGenerate={props.canGenerate}
          disabledReason={props.disabledReason}
          label={draft ? L.regenerate : L.generate}
          variant={draft ? "outline" : "default"}
        />
      </DialogFooter>
    </FormDialog>
  );
}

function DraftContent({
  draft,
  extraActions,
}: Pick<DraftDialogProps, "extraActions"> & { draft: AssistantDraft }) {
  const [text, setText] = useState(draft.text);
  return (
    <>
      <DraftText value={text} onChange={setText} />
      <UnverifiedCodes codes={draft.unverifiedCodes} />
      <DraftSources sources={draft.sources} />
      {draft.model && <p className="text-ink-secondary text-[0.75rem]">{L.model(draft.model)}</p>}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        {extraActions?.(text)}
        <CopyTextButton text={text} />
      </div>
    </>
  );
}
