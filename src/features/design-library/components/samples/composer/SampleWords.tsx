"use client";

import { useId } from "react";

import {
  LIBRARY_SAMPLE_LABELS as S,
  SAMPLE_FACE_FONTS,
  SAMPLE_FACE_LABELS,
  SAMPLE_FACES,
  SAMPLE_LABEL_STYLE_LABELS,
  SAMPLE_LABEL_STYLES,
} from "@/constants";

import { isDrawnSay, piecesUsed } from "@/features/design-library/sample/sample-doc";

import {
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { FIELD_LABEL_CLASS, fieldA11y, FormField } from "@/components/shared/FormField";
import { FormSelect } from "@/components/shared/FormSelect";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { Checkbox } from "@/components/ui/checkbox";

import { useTextKit } from "../../text-fonts";
import { InkField } from "./InkField";

import type { SampleFace } from "@/constants";
import type { ComposerState } from "./useSampleComposer";

const LABEL_STYLE_OPTIONS = SAMPLE_LABEL_STYLES.map((value) => ({
  value,
  label: SAMPLE_LABEL_STYLE_LABELS[value],
}));

/** Kiểu chữ và màu của tên quán, dòng nhỏ; nhãn (chỉ kiểu "Nhãn giữa nền"). */
export function SampleWords({ composer }: { composer: ComposerState }) {
  const { doc, change, problems } = composer;
  const { fonts } = useTextKit();
  const faceId = useId();
  const styleId = useId();
  const pieces = piecesUsed(doc);
  const inkProps = { colours: doc.colours };
  const switches = [
    { key: "spaced", label: S.spaced, shown: doc.layout === "STAND" },
    { key: "saySmall", label: S.saySmall, shown: pieces.some(isDrawnSay) },
  ] as const;
  return (
    <DetailPanel title={S.words}>
      <div className="grid items-start gap-4 sm:grid-cols-3">
        <FormField id={faceId} label={S.face}>
          <FormSelect
            value={doc.face}
            onValueChange={(value) => change({ face: value as SampleFace })}
          >
            <SelectTrigger {...fieldA11y(faceId)} className={FORM_INPUT_CLASS}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SAMPLE_FACES.map((face) => {
                const { code, bold } = SAMPLE_FACE_FONTS[face];
                return (
                  <SelectItem key={face} value={face}>
                    <span style={{ fontFamily: fonts[code]?.family, fontWeight: bold ? 700 : 400 }}>
                      {SAMPLE_FACE_LABELS[face]}
                    </span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </FormSelect>
        </FormField>
        <InkField
          {...inkProps}
          label={S.nameInk}
          value={doc.nameInk}
          error={problems.nameInk}
          onChange={(nameInk) => change({ nameInk })}
        />
        <InkField
          {...inkProps}
          label={S.lineInk}
          value={doc.lineInk}
          error={problems.lineInk}
          onChange={(lineInk) => change({ lineInk })}
        />
        {doc.layout === "LABEL" && (
          <>
            <div className="space-y-1">
              <span id={styleId} className={FIELD_LABEL_CLASS}>
                {S.labelStyle}
              </span>
              <div>
                <SegmentedControl
                  labelledBy={styleId}
                  value={doc.labelStyle}
                  options={LABEL_STYLE_OPTIONS}
                  onChange={(labelStyle) => change({ labelStyle })}
                />
              </div>
            </div>
            <InkField
              {...inkProps}
              label={S.labelFill}
              value={doc.labelFill}
              error={problems.labelFill}
              // BR-30: trong khung thì chữ nằm trên nền trống
              disabled={doc.labelFill === "PAPER" && pieces.some((piece) => piece.role === "FRAME")}
              onChange={(labelFill) => change({ labelFill })}
            />
            <InkField
              {...inkProps}
              label={S.labelLine}
              value={doc.labelLine}
              onChange={(labelLine) => change({ labelLine })}
            />
          </>
        )}
      </div>
      {switches
        .filter(({ shown }) => shown)
        .map(({ key, label }) => (
          <label
            key={key}
            className="text-ink-primary mt-4 flex w-fit cursor-pointer items-center gap-2 text-sm"
          >
            <Checkbox
              checked={doc[key]}
              onCheckedChange={(checked) => change({ [key]: checked === true })}
            />
            {label}
          </label>
        ))}
    </DetailPanel>
  );
}
