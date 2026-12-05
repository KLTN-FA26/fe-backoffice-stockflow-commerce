"use client";

import { Plus } from "lucide-react";

import { UI_LABELS } from "@/constants";

import { Button } from "@/components/ui/button";

import { CheckField, ChoiceField, Section, TextField } from "./fields";
import { PickFacesPicker } from "./PickFacesPicker";
import { PlacementFields } from "./PlacementFields";
import { ShelfBuildFields } from "./ShelfBuildFields";

import type { DraftShelf, DraftZone } from "@/features/warehouse-map/draft";
import type { DraftIssues } from "@/features/warehouse-map/draft-rules";
import type { PlaceLocks } from "@/features/warehouse-map/lifecycle";

const E = UI_LABELS.warehouseMap.editor;
const P = UI_LABELS.warehouseMap.panel;
/** Radix Select không nhận giá trị rỗng — giá trị đại diện "không thuộc zone". */
const NO_ZONE = "none";

/**
 * Thông số kệ: mã (chỉ khi chưa lưu, BR-13), tên, zone, vị trí, mặt lấy hàng (sơ đồ), tầng & bin.
 */
export function ShelfFields({
  shelf,
  zones,
  issues,
  locks,
  onPatch,
  onAddZone,
}: {
  shelf: DraftShelf;
  zones: readonly DraftZone[];
  issues: DraftIssues;
  locks: PlaceLocks;
  onPatch: (patch: Partial<DraftShelf>) => void;
  onAddZone: () => void;
}) {
  const zoneOptions = [
    { value: NO_ZONE, label: P.noZone },
    ...zones.map((zone) => ({ value: zone.key, label: zone.name })),
  ];
  const saved = shelf.id !== null;
  const name = (
    <TextField
      id="shelf-name"
      label={E.name}
      value={shelf.name}
      onChange={(name) => onPatch({ name })}
      disabled={locks.identity}
      error={issues.name}
    />
  );
  return (
    <>
      {/* Kệ đã lưu: mã nằm ở tiêu đề dialog và không đổi được (BR-13) — không vẽ ô mã bị khoá trông như ô trống */}
      {saved ? (
        name
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-2">
          <TextField
            id="shelf-code"
            label={E.code}
            code
            value={shelf.code}
            onChange={(code) => onPatch({ code })}
            error={issues.code}
          />
          {name}
        </div>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
        <ChoiceField
          id="shelf-zone"
          label={P.zone}
          value={shelf.zoneKey ?? NO_ZONE}
          options={zoneOptions}
          onChange={(key) => onPatch({ zoneKey: key === NO_ZONE ? null : key })}
          disabled={locks.identity}
        />
        <Button
          type="button"
          variant="outline"
          onClick={onAddZone}
          disabled={locks.identity}
          className="h-9 rounded-(--field-radius)"
        >
          <Plus className="text-dot-info size-3.5" aria-hidden />
          {E.zoneNew}
        </Button>
      </div>
      <PlacementFields
        idPrefix="shelf"
        footprint={shelf.footprint}
        disabled={locks.geometry}
        error={issues.placement}
        onChange={(footprint) => onPatch({ footprint })}
      />
      <Section title={E.pickFaces} error={issues.pickFaces}>
        <div className="flex items-start gap-6">
          <PickFacesPicker
            faces={shelf.pickFaces}
            disabled={locks.geometry}
            onChange={(pickFaces) => onPatch({ pickFaces })}
          />
          <div className="flex min-w-0 flex-col gap-3 pt-1">
            <p className="text-ink-secondary text-xs">{E.pickFacesHint}</p>
            <div className="space-y-1">
              <CheckField
                id="shelf-obstacle"
                label={E.obstacle}
                checked={shelf.obstacle}
                onChange={(obstacle) => onPatch({ obstacle })}
                disabled={locks.geometry}
              />
              <p className="text-ink-tertiary pl-6 text-xs">{E.obstacleHint}</p>
            </div>
          </div>
        </div>
      </Section>
      {shelf.build && (
        <ShelfBuildFields
          shelf={shelf}
          build={shelf.build}
          error={issues.build}
          onChange={(build) => onPatch({ build })}
        />
      )}
    </>
  );
}
