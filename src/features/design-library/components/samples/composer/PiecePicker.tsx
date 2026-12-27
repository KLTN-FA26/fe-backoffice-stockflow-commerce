"use client";

import { useState } from "react";

import {
  DESIGN_LIBRARY_KIND_LABELS,
  DESIGN_LIBRARY_SAMPLE,
  LIBRARY_SAMPLE_LABELS as S,
  SAMPLE_ROLE_KINDS,
  SAMPLE_ROLE_LABELS,
} from "@/constants";

import { Alert } from "@/components/shared/Alert";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { FormDialog } from "@/components/shared/FormDialog";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

import { PickableTile } from "./PickableTile";
import { usePickables } from "./usePickables";

import type { DesignLibraryTab, SampleRole } from "@/constants";
import type { DocPiece, SampleDoc } from "@/features/design-library/sample/sample-doc";

const LOADING_TILES = 10;

interface PiecePickerProps {
  role: SampleRole;
  colours: SampleDoc["colours"];
  onPick: (pieces: DocPiece[]) => void;
  onClose: () => void;
}

/** Chọn hình cho một vai: từ các tab của kho, hoặc hình một mẫu khác đang dùng. Bấm vào hình là chọn. */
export function PiecePicker({ role, colours, onPick, onClose }: PiecePickerProps) {
  const kinds = SAMPLE_ROLE_KINDS[role];
  const [from, setFrom] = useState<DesignLibraryTab>(kinds[0] ?? DESIGN_LIBRARY_SAMPLE);
  const [search, setSearch] = useState("");
  const { options, isPending, isError, retry } = usePickables(role, from, search);
  const title = S.pickTitle(SAMPLE_ROLE_LABELS[role]);
  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} className="sm:max-w-3xl">
      <DialogHeader className="border-border-default border-b px-4 py-3">
        <DialogTitle className="text-ink-primary text-base font-semibold">{title}</DialogTitle>
        <DialogDescription className="sr-only">{title}</DialogDescription>
      </DialogHeader>
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl<DesignLibraryTab>
            label={S.pickSource}
            value={from}
            onChange={setFrom}
            options={[
              ...kinds.map((kind) => ({ value: kind, label: DESIGN_LIBRARY_KIND_LABELS[kind] })),
              { value: DESIGN_LIBRARY_SAMPLE, label: S.pickFromSamples },
            ]}
          />
          <Input
            autoFocus
            type="search"
            aria-label={S.pickSearch}
            placeholder={S.pickSearch}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className={`${FORM_INPUT_CLASS} min-w-48 flex-1`}
          />
        </div>
        <div className="h-[55vh] overflow-y-auto p-1">
          {isError ? (
            <Alert tone="danger">
              {S.pickFailed}{" "}
              <Button type="button" variant="link" size="sm" onClick={retry}>
                {S.pickRetry}
              </Button>
            </Alert>
          ) : !isPending && options.length === 0 ? (
            <p className="text-ink-secondary py-8 text-center text-sm">{S.pickEmpty}</p>
          ) : (
            <ul aria-label={title} className="grid grid-cols-3 gap-3 sm:grid-cols-5">
              {isPending
                ? Array.from({ length: LOADING_TILES }, (_, i) => (
                    <li key={i}>
                      <Skeleton className="aspect-square w-full" />
                    </li>
                  ))
                : options.map((option) => (
                    <PickableTile
                      key={option.key}
                      option={option}
                      colours={colours}
                      onPick={() => onPick(option.pieces())}
                    />
                  ))}
            </ul>
          )}
        </div>
      </div>
      <div className="border-border-default flex justify-end border-t px-4 py-3">
        <Button type="button" variant="outline" onClick={onClose}>
          {S.pickClose}
        </Button>
      </div>
    </FormDialog>
  );
}
