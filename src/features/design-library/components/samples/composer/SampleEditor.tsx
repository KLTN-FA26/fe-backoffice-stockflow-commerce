"use client";

import { useState } from "react";

import { LIBRARY_SAMPLE_LABELS as S, TEXT_TEMPLATE_LABELS as T } from "@/constants";

import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";

import { copyDocOf, EMPTY_SAMPLE, sampleDocOf } from "@/features/design-library/sample/sample-doc";

import { Alert } from "@/components/shared/Alert";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";

import { SampleColours } from "./SampleColours";
import { SampleInfo } from "./SampleInfo";
import { SamplePieces } from "./SamplePieces";
import { SamplePreviewPane } from "./SamplePreviewPane";
import { SampleSaveBar } from "./SampleSaveBar";
import { SampleWords } from "./SampleWords";
import { useSampleComposer } from "./useSampleComposer";
import { useSampleSave } from "./useSampleSave";

import type { LibraryActions } from "@/features/design-library/lifecycle";
import type { LibrarySample } from "@/features/design-library/types";

interface SampleEditorProps {
  /** `null` = ghép mẫu mới. */
  sample: LibrarySample | null;
  /** Mẫu mới chép từ mẫu này. */
  copyOf?: LibrarySample;
  can: LibraryActions;
  /** Địa chỉ trang khách để vẽ thử; `null` = chưa khai. */
  storefront: string | null;
}

/** Màn soạn một mẫu ghép (docs 12 §4.13 bước 51–53): các phần của mẫu bên trái, hình xem thử bên phải. */
export function SampleEditor({ sample, copyOf, can, storefront }: SampleEditorProps) {
  const [initial] = useState(() =>
    sample ? sampleDocOf(sample) : copyOf ? copyDocOf(copyOf) : EMPTY_SAMPLE,
  );
  const composer = useSampleComposer(initial);
  const save = useSampleSave(sample, composer);
  const guard = useUnsavedGuard(save.dirty);
  const { current } = save;
  useBreadcrumbLabel(current?.id, current?.name);

  return (
    <div className="surface-soft surface-compact space-y-4 pb-24">
      <h1 className="sr-only">{current ? S.editTitle(current.name) : S.createTitle}</h1>
      {save.conflict && (
        <Alert tone="warning">
          <span className="text-ink-primary">{T.conflict}</span>{" "}
          <Button type="button" variant="link" size="sm" onClick={() => void save.reload()}>
            {T.reload}
          </Button>
        </Alert>
      )}
      {save.error && (
        <div role="alert">
          <Alert tone="danger">{save.error}</Alert>
        </div>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-4">
          <SampleInfo composer={composer} />
          <SamplePieces composer={composer} />
          <SampleColours composer={composer} />
          <SampleWords composer={composer} />
        </div>
        <div className="lg:sticky lg:top-4">
          <SamplePreviewPane composer={composer} storefront={storefront} />
        </div>
      </div>
      <SampleSaveBar
        problems={composer.problems}
        save={save}
        canSave={current ? can.update : can.create}
        canShow={can.update}
      />
      <ConfirmDialog
        open={guard.blocked}
        onOpenChange={(open) => !open && guard.stay()}
        title={T.leaveTitle}
        description={S.leaveDescription}
        confirmLabel={T.leave}
        cancelLabel={T.stay}
        onConfirm={guard.leave}
      />
    </div>
  );
}
