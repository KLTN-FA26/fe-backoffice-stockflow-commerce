import { Droplets, Grid3x3, Info, PackageCheck, Ruler } from "lucide-react";

import { PRINT_METHOD_LABELS as L } from "@/constants";

import type { FieldErrors } from "react-hook-form";
import type { PrintMethodForm } from "@/features/print-method/types";

export type PrintMethodStepKey = "general" | "ink" | "detail" | "order" | "matrix";

/** Trạng thái một bước trên stepper — cùng nghĩa với wizard sản phẩm. */
export type PrintMethodStepStatus = "active" | "done" | "error" | "idle";

export type PrintMethodStep = { key: PrintMethodStepKey; label: string; icon: typeof Info };

/** Mỗi khối ô của form một bước; bước cuối là ma trận + lý do + nút tạo. */
export const PRINT_METHOD_STEPS: readonly PrintMethodStep[] = [
  { key: "general", label: L.stepGeneral, icon: Info },
  { key: "ink", label: L.stepInk, icon: Droplets },
  { key: "detail", label: L.stepDetail, icon: Ruler },
  { key: "order", label: L.stepOrder, icon: PackageCheck },
  { key: "matrix", label: L.stepMatrix, icon: Grid3x3 },
];

type Field = keyof PrintMethodForm;

/** Nguồn duy nhất: ô → bước (lỗi zod / BE nhảy về bước sớm nhất có lỗi). Ma trận là state riêng, không ở đây. */
const FIELD_STEP: Record<Field, PrintMethodStepKey> = {
  code: "general",
  name: "general",
  sortOrder: "general",
  customerNote: "general",
  inkMode: "ink",
  maxColours: "ink",
  whiteInk: "ink",
  whiteCounts: "ink",
  whiteUnderbase: "ink",
  specialInks: "ink",
  toneMode: "ink",
  overLimitPolicy: "ink",
  taperedCupArtwork: "ink",
  minLineMm: "detail",
  minTextPt: "detail",
  minReverseLineMm: "detail",
  minReverseTextPt: "detail",
  minOrderQuantity: "order",
  leadTimeDays: "order",
  note: "matrix",
};

const ORDER = PRINT_METHOD_STEPS.map((s) => s.key);
const FIELDS = Object.keys(FIELD_STEP) as Field[];

/** Ô cần `trigger()` khi bấm "Tiếp tục" ở một bước. */
export const fieldsOfStep = (step: PrintMethodStepKey): Field[] =>
  FIELDS.filter((f) => FIELD_STEP[f] === step);

/** Bước chứa ô lỗi BE trả về; ô không có trên form (vd `cells[0].maxColours`) → bước ma trận. */
export const stepOfField = (field: string): PrintMethodStepKey =>
  field in FIELD_STEP ? FIELD_STEP[field as Field] : "matrix";

export function earliestStep(steps: Iterable<PrintMethodStepKey>): PrintMethodStepKey | undefined {
  return [...steps].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))[0];
}

/** Lỗi theo bước — cho khung "Cần xử lý" và trạng thái stepper. */
export function issuesByStep(
  errors: FieldErrors<PrintMethodForm>,
): Map<PrintMethodStepKey, string[]> {
  const map = new Map<PrintMethodStepKey, string[]>();
  for (const field of FIELDS) {
    const message = errors[field]?.message;
    if (typeof message !== "string" || !message) continue;
    const step = FIELD_STEP[field];
    map.set(step, [...(map.get(step) ?? []), message]);
  }
  return map;
}
