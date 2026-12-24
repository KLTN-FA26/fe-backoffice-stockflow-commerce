"use client";

import { useId } from "react";

import { TEXT_TEMPLATE_LABELS as T, TEXT_TEMPLATE_LIMITS as LIMITS } from "@/constants";

import { coloursOf } from "@/features/design-library/text/text-doc";
import { changePart, setAlign, setFont } from "@/features/design-library/text/text-ops";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { FORM_SELECT_CLASS, FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { FormField } from "@/components/shared/FormField";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { Textarea } from "@/components/ui/textarea";

import { ColourField } from "./ColourField";
import { PartNumberField } from "./PartNumberField";
import { PartOutline } from "./PartOutline";
import { StyleToggles } from "./StyleToggles";

import type { DocPart } from "@/features/design-library/text/text-doc";
import type { TextEditorState } from "./useTextEditor";

const ALIGNS = (["left", "center", "right"] as const).map((value) => ({
  value,
  label: T.aligns[value],
}));

/** Thuộc tính của phần đang chọn; đổi là thấy ngay trên khung. */
export function PartPanel({
  part,
  editor,
  ready,
}: {
  part: DocPart;
  editor: TextEditorState;
  /** Phông đã nạp: đổi lề phải đo chữ nên chờ. */
  ready: boolean;
}) {
  const id = useId();
  const { doc, kit } = editor;
  const patch = (field: string, values: Partial<DocPart>) =>
    editor.change(
      changePart(doc, part.id, (before) => ({ ...before, ...values })),
      `${field}:${part.id}`,
    );
  return (
    <div className="space-y-3">
      <FormField id={`${id}-content`} label={T.content}>
        <Textarea
          id={`${id}-content`}
          rows={2}
          maxLength={LIMITS.contentMax}
          className={FORM_TEXTAREA_CLASS}
          value={part.content}
          onChange={(event) => patch("content", { content: event.target.value })}
        />
      </FormField>
      <FormField id={`${id}-font`} label={T.font}>
        <Select
          value={part.fontCode}
          onValueChange={(code) => code && editor.change(setFont(doc, part.id, code, kit.fonts))}
        >
          <SelectTrigger id={`${id}-font`} className={FORM_SELECT_CLASS}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(kit.fonts).map(([code, font]) => (
              <SelectItem key={code} value={code}>
                <span style={{ fontFamily: font.family }}>{font.label}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>
      <div className="grid grid-cols-2 items-end gap-3">
        <PartNumberField
          label={T.size}
          value={part.sizePt}
          range={LIMITS.sizePt}
          rangeText={T.sizeRange}
          suffix="pt"
          onChange={(sizePt) => patch("size", { sizePt })}
        />
        <StyleToggles
          part={part}
          font={kit.fonts[part.fontCode]}
          onChange={(values) => patch("style", values)}
        />
      </div>
      <SegmentedControl
        label={T.align}
        columns={3}
        value={part.align}
        options={ALIGNS}
        disabled={!ready}
        onChange={(align) => editor.change(setAlign(doc, part.id, align, kit))}
      />
      <ColourField
        label={T.colour}
        value={part.color}
        palette={coloursOf(doc)}
        onChange={(color) => patch("color", { color })}
      />
      <PartOutline
        part={part}
        palette={coloursOf(doc)}
        onChange={(outline) => patch("outline", { outline })}
      />
      <div className="grid grid-cols-2 gap-3">
        <PartNumberField
          label={T.spacing}
          value={part.letterSpacingEm * 100}
          range={LIMITS.spacingPercent}
          rangeText={T.spacingRange}
          suffix="%"
          onChange={(percent) =>
            patch("spacing", { letterSpacingEm: Math.round(percent * 100) / 10_000 })
          }
        />
        <PartNumberField
          label={T.lineHeight}
          value={part.lineHeight}
          range={LIMITS.lineHeight}
          rangeText={T.lineHeightRange}
          onChange={(lineHeight) => patch("line", { lineHeight })}
        />
      </div>
    </div>
  );
}
